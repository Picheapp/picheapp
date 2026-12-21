import { NextResponse } from 'next/server';
import { db } from '@/lib/auth';
import { adminId } from '@/lib/importer/admin';
import { traerFicha } from '@/lib/buscador/platea';
import { mismo, mezclar } from '@/lib/importer/unir';
import { slugify, type Negocio } from '@/lib/buscador/tipos';
import { describir } from '@/lib/importer/ia';
import { prepararDatos } from '@/lib/importer/reglas';
import { leerWebOficial } from '@/lib/importer/web';

export const maxDuration = 60;

export async function POST(req: Request) {
  const uid = await adminId();
  if (!uid) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const c = db();
  if (!c) return NextResponse.json({ error: 'La base de datos no está conectada.' }, { status: 500 });
  const b = await req.json().catch(() => ({}));
  if (typeof b.job_id !== 'string' || !/^[\da-f-]{36}$/i.test(b.job_id)) return NextResponse.json({ error: 'Lote inválido.' }, { status: 400 });
  const { data: job } = await c.from('import_jobs').select('id,categoria,pueblo,procesados,encontrados,usar_ia,estado,error,fuentes')
    .eq('id', b.job_id).eq('created_by', uid).maybeSingle();
  if (!job || job.procesados >= job.encontrados) return NextResponse.json({ error: 'Este lote no está abierto.' }, { status: 409 });

  const procesados = job.procesados + 1;
  const { id: loteId, error: previoError, encontrados, procesados: prevProcesados } = job;
  async function terminar(fallo?: string) {
    const error = previoError || fallo || null;
    const estado = procesados >= encontrados ? (error ? 'error' : 'listo') : 'procesando';
    await c!.from('import_jobs').update({ procesados, estado, error }).eq('id', loteId).eq('procesados', prevProcesados);
  }

  try {
    let neg: Negocio;
    if (b.item?.tipo === 'web' && job.fuentes.includes('web')) {
      neg = await leerWebOficial(b.item.url, job.categoria, job.pueblo);
    } else if (b.item?.tipo === 'platea' && job.fuentes.includes('platea')) {
      neg = await traerFicha(String(b.item.url), job.categoria, job.pueblo);
      // No usar coordenadas de enlaces de Maps como coordenadas propias.
      neg.latitud = null; neg.longitud = null;
      if (b.leer_web !== false && neg.sitio_web) {
        try {
          const oficial = await leerWebOficial(neg.sitio_web, job.categoria, job.pueblo);
          const sitio = slugify(oficial.nombre), ficha = slugify(neg.nombre);
          if (sitio === ficha || (sitio.length >= 6 && ficha.startsWith(sitio + '-')) || (ficha.length >= 6 && sitio.startsWith(ficha + '-'))) {
            neg = mezclar(oficial, neg);
          } else neg.avisos.push('El nombre de la web no coincide con la ficha. No se mezclaron los datos.');
        } catch { neg.avisos.push('No se pudo corroborar el sitio web; se conservó la ficha del directorio.'); }
      }
    } else return NextResponse.json({ error: 'La referencia no se puede guardar como ficha. Usa una fuente independiente.' }, { status: 400 });
    if (!neg.nombre) throw new Error('La página no identifica el negocio.');
    const texto = neg.texto_web;
    neg = prepararDatos(neg);

    if (b.solo_fotos && !neg.fotos.length) {
      await terminar();
      return NextResponse.json({ saltado: true, nombre: neg.nombre, motivo: 'sin foto autorizada' });
    }

    // Una sucursal con teléfono compartido no se fusiona automáticamente entre municipios.
    const { data: previos, error: ePrevio } = await c.from('import_candidates').select('id,datos,solo_google')
      .eq('pueblo', neg.pueblo).eq('estado', 'pendiente').eq('slug', neg.slug).limit(12);
    if (ePrevio) throw new Error('No se pudo comprobar si la ficha estaba pendiente.');
    const previo = (previos ?? []).find((p) => !(p.solo_google ?? []).length &&
      (mismo(p.datos as Negocio, neg) || slugify(p.datos?.nombre) === slugify(neg.nombre)));

    let enDir: string | null = null;
    if (neg.google_place_id) {
      const { data, error } = await c.from('listings').select('id').eq('google_place_id', neg.google_place_id).limit(1);
      if (error) throw new Error('No se pudo verificar el ID de ubicación.');
      enDir = data?.[0]?.id ?? null;
    }
    if (!enDir) {
      const { data, error } = await c.from('listings').select('id,name,phone').eq('town', neg.pueblo).ilike('name', neg.nombre.replace(/[%_\\]/g, '\\$&')).limit(12);
      if (error) throw new Error('No se pudo verificar si el negocio ya está en el directorio.');
      enDir = (data ?? []).find((x) => slugify(x.name) === slugify(neg.nombre))?.id ?? null;
    }

    const modelo = b.proveedor_ia === 'gpt' ? 'gpt' : 'claude';
    const ia = job.usar_ia && texto ? await describir({ ...neg, texto_web: texto }, req, modelo) : null;
    if (job.usar_ia && !ia) neg.avisos.push(texto ? 'La IA no devolvió una sugerencia; los datos de la fuente se conservaron.' : 'Sin texto del sitio oficial para analizar con IA.');
    const base = prepararDatos(previo ? mezclar(previo.datos as Negocio, neg) : neg);
    const fila = {
      job_id: job.id, slug: base.slug, nombre: base.nombre, categoria: base.categoria, pueblo: base.pueblo,
      telefono: base.telefono ?? null, sitio_web: base.sitio_web ?? null, google_place_id: base.google_place_id ?? null,
      datos: base, solo_google: [], duplicado_de: enDir, ...(ia ? { ia: { ...ia, proveedor: modelo } } : {}),
      estado: enDir ? 'repetido' : 'pendiente',
    };
    const res = previo
      ? await c.from('import_candidates').update(fila).eq('id', previo.id).eq('estado', 'pendiente').select().single()
      : await c.from('import_candidates').insert(fila).select().single();
    if (res.error) throw new Error('No se pudo guardar la ficha pendiente.');
    await terminar();
    return NextResponse.json(res.data);
  } catch (e) {
    const mensaje = e instanceof Error ? e.message : 'No se pudo procesar esta ficha.';
    await terminar(mensaje.slice(0, 250));
    return NextResponse.json({ error: mensaje }, { status: 422 });
  }
}
