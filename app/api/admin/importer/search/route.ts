import { NextResponse } from 'next/server';
import { db } from '@/lib/auth';
import { adminId } from '@/lib/importer/admin';
import { categories } from '@/lib/data';
import { CATEGORIAS, listar, urlsListado, seguro } from '@/lib/buscador/platea';
import { buscarGoogle, claveGoogle, usoGoogle } from '@/lib/importer/google';
import { urlOficial } from '@/lib/importer/reglas';

export const maxDuration = 60;
type Item = { tipo: 'platea' | 'web'; url: string };

export async function POST(req: Request) {
  const uid = await adminId();
  if (!uid) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const c = db();
  if (!c) return NextResponse.json({ error: 'La base de datos no está conectada.' }, { status: 500 });
  const b = await req.json().catch(() => ({}));
  const pueblo = String(b.pueblo ?? '').trim().slice(0, 60);
  const categoria = String(b.categoria ?? 'restaurantes').trim().slice(0, 60);
  if (!pueblo || !(Object.hasOwn(CATEGORIAS, categoria) || categories.some((x) => x.slug === categoria))) return NextResponse.json({ error: 'Escoge un municipio y una categoría.' }, { status: 400 });
  const limite = Math.min(Math.max(Math.floor(Number(b.limite) || 15), 1), b.usar_ia ? 15 : 60);
  const fuentes = Array.isArray(b.fuentes) ? b.fuentes : ['platea'];
  const avisos: string[] = [];
  const items: Item[] = [];
  const sitiosRaw = Array.isArray(b.urls_web) ? b.urls_web.slice(0, 60) : [];
  const sitios = sitiosRaw.map(urlOficial).filter((u: URL | null): u is URL => !!u);
  if (sitiosRaw.length > sitios.length) avisos.push('Se omitieron enlaces no válidos. Usa URLs HTTPS del negocio.');
  for (const url of new Set<string>(sitios.map((u: URL) => u.href))) items.push({ tipo: 'web', url });

  const google = fuentes.includes('google') && claveGoogle()
    ? buscarGoogle(pueblo, categoria, limite, b.consulta_google).then((resultados) => ({ resultados })).catch((e: unknown) => ({ resultados: [], aviso: e instanceof Error ? e.message : 'No se pudo consultar Google Places.' }))
    : Promise.resolve({ resultados: [], aviso: fuentes.includes('google') ? 'Google Places no está conectado.' : undefined });

  if (fuentes.includes('platea') && items.length < limite) {
    try {
      const pegados = (Array.isArray(b.urls_platea) ? b.urls_platea : []).slice(0, 60).filter((u: unknown): u is string =>
        typeof u === 'string' && /^https:\/\/(www\.)?plateapr\.com\/directorio\//.test(u),
      );
      const fichas: string[] = pegados.map(seguro);
      if (!fichas.length) {
        for (const u of (await urlsListado(pueblo, categoria)).slice(0, 2)) {
          fichas.push(...(await listar(u, Math.min(Math.max(Number(b.paginas) || 1, 1), 3))));
          if (fichas.length >= limite - items.length) break;
        }
      }
      for (const url of new Set(fichas)) items.push({ tipo: 'platea', url });
      if (!fichas.length) avisos.push('El directorio no devolvió fichas para esa búsqueda. Puedes agregar webs oficiales.');
    } catch { avisos.push('No se pudo consultar el directorio. Puedes intentar con sitios oficiales.'); }
  }
  const resultado = await google;
  if ('aviso' in resultado && resultado.aviso) avisos.push(resultado.aviso);
  const lote = items.slice(0, limite);
  const { data: job, error } = await c.from('import_jobs').insert({
    created_by: uid, pueblo, categoria, fuentes: [...new Set([
      ...fuentes.filter((f: unknown) => f === 'platea' || f === 'google'), ...(sitios.length ? ['web'] : []),
    ])], usar_ia: b.usar_ia === true, estado: lote.length ? 'procesando' : 'listo', encontrados: lote.length,
  }).select('id').single();
  if (error || !job) return NextResponse.json({ error: 'No se pudo crear el lote de importación.' }, { status: 500 });
  return NextResponse.json({ job_id: job.id, items: lote, avisos, google: resultado.resultados, cuota_google: fuentes.includes('google') && claveGoogle() ? await usoGoogle() : undefined }, { headers: { 'Cache-Control': 'private, no-store' } });
}
