import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/auth';
import { categories } from '@/lib/data';
import { municipioImportador } from '@/lib/importer/municipios';
import { CATEGORIA, TIPO } from '@/lib/buscador/categorias';
import { adminId } from '@/lib/importer/admin';
import { leerWebOficial } from '@/lib/importer/web';
import { googleDraftInput, googleDraftRow, listingDuplicate } from '@/lib/importer/google-draft';

export const maxDuration = 45;
const headers = { 'Cache-Control': 'private, no-store' };
const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers });

export async function POST(req: Request) {
  if (!await adminId()) return json({error:'No autorizado.'}, 401);
  if (!/^application\/json(?:;|$)/i.test(req.headers.get('content-type') ?? '')) return json({error:'Formato inválido.'}, 415);
  const c = db();
  if (!c) return json({error:'La base de datos no está conectada.'}, 503);
  const input = googleDraftInput(await req.json().catch(() => null));
  if (!input || !municipioImportador(input.town)) return json({error:'Completa el municipio y la fuente independiente; no uses datos de Google Maps.'}, 400);
  const category = Object.hasOwn(CATEGORIA, input.category) ? CATEGORIA[input.category] : input.category;
  if (!categories.some(x => x.slug === category)) return json({error:'Selecciona una categoría válida.'}, 400);

  const edit = (id:string, existing = true) => json({id, existing, edit: '/panel/editar/' + encodeURIComponent(id)}, existing ? 200 : 201);
  const byPlace = () => c.from('listings').select('id').eq('google_place_id', input.placeId)
    .order('id').limit(1);
  const known = await byPlace();
  if (known.error) return json({error:'No se pudo verificar si ya existe. No se guardó nada.'}, 503);
  if (known.data?.[0]) return edit(known.data[0].id);

  let fields: {name:string; address?:string|null; phone?:string|null; url?:string|null};
  if (input.mode === 'manual') fields = input;
  else {
    try {
      const official = await leerWebOficial(input.url, input.category, input.town);
      if (!official.direccion) return json({error:'No se encontró la dirección en el sitio oficial. Usa su página de contacto o el ingreso manual con una fuente independiente.'}, 422);
      fields = { name:official.nombre, address:official.direccion, phone:official.telefono, url:official.sitio_web };
    } catch (error) {
      return json({error:error instanceof Error ? error.message : 'No se pudo leer el sitio oficial.'}, 422);
    }
  }
  const row = googleDraftRow(input, fields, category, Object.hasOwn(TIPO, input.category) ? TIPO[input.category] : undefined);

  // Compare only identity columns. Cursor pagination honors PostgREST's row limit and does not silently skip names with accents.
  let cursor = '';
  const pageSize = 400;
  let finished = false;
  for (let i = 0; i < 60; i++) {
    const page = await c.from('listings').select('id,name,town,address,phone,google_place_id')
      .gt('id', cursor).order('id').limit(pageSize);
    if (page.error || !page.data) return json({error:'No se pudieron verificar duplicados. No se guardó nada.'}, 503);
    const duplicate = listingDuplicate(row, page.data);
    if (duplicate) return edit(duplicate.id);
    if (page.data.length < pageSize) { finished = true; break; }
    cursor = page.data[page.data.length - 1].id;
  }
  if (!finished) return json({error:'No se pudo completar la verificación de duplicados. No se guardó nada.'}, 503);

  const lastCheck = await byPlace();
  if (lastCheck.error) return json({error:'No se pudo verificar si ya existe. No se guardó nada.'}, 503);
  if (lastCheck.data?.[0]) return edit(lastCheck.data[0].id);
  const created = await c.from('listings').insert(row).select('id').single();
  if (created.error?.code === '23505') {
    const retry = await byPlace();
    if (retry.data?.[0]) return edit(retry.data[0].id);
  }
  if (created.error || !created.data) return json({error:'No se pudo guardar el borrador pendiente.'}, 503);
  revalidatePath('/admin');
  return edit(created.data.id, false);
}
