// POST { ids: [...], accion: "aprobar" | "rechazar", publicar?: boolean }
// Aprobar copia el candidato al directorio de Pichea (tabla listings).
// Los campos que solo trajo Google no se copian (reglas de Google).
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/auth';
import { adminId } from '@/lib/importer/admin';
import { BGS, CATEGORIA, TIPO } from '@/lib/buscador/categorias';
import { categories } from '@/lib/data';
import { prepararDatos } from '@/lib/importer/reglas';
import type { Negocio } from '@/lib/buscador/tipos';

// Trabajo largo: no depende del límite corto del resto del sitio.
export const maxDuration = 300;

const cut = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

export async function POST(req: Request) {
  const uid = await adminId();
  if (!uid) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const c = db();
  if (!c) return NextResponse.json({ error: 'La base de datos no está conectada.' }, { status: 500 });
  const b = await req.json().catch(() => ({}));
  const ids = [...new Set<string>((Array.isArray(b.ids) ? b.ids : []).filter((id: unknown): id is string => typeof id === 'string' && /^[\da-f-]{36}$/i.test(id)))].slice(0, 200);
  if (!ids.length) return NextResponse.json({ error: 'Selecciona fichas pendientes.' }, { status: 400 });
  const ahora = new Date().toISOString();

  if (b.accion === 'rechazar') {
    const { data, error } = await c.from('import_candidates').update({ estado: 'rechazado', revisado_por: uid, revisado_at: ahora }).in('id', ids).in('estado', ['pendiente', 'repetido']).select('id');
    return error ? NextResponse.json({ error: 'No se pudieron rechazar las fichas.' }, { status: 500 }) : NextResponse.json({ rechazados: data?.length ?? 0 });
  }
  if (b.accion !== 'aprobar') return NextResponse.json({ error: 'Acción inválida' }, { status: 400 });

  const { data: cands, error } = await c.from('import_candidates').select('*').in('id', ids).eq('estado', 'pendiente');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const resultado = { aprobados: 0, aprobados_ids: [] as string[], errores: [] as string[] };
  const pendientes = new Set((cands ?? []).map((cand) => cand.id));
  for (const id of ids) {
    if (!pendientes.has(id)) resultado.errores.push('Una ficha seleccionada ya no está pendiente. Actualiza la bandeja antes de continuar.');
  }

  for (const [i, cand] of (cands ?? []).entries()) {
    const n = prepararDatos({ ...cand.datos as Negocio, solo_google: cand.solo_google ?? [] });
    const sg = new Set<string>(cand.solo_google ?? []);
    const v = (campo: string, valor: unknown) => (sg.has(campo) ? null : (valor ?? null));
    const name = cut(v('nombre', n.nombre), 120);
    if (!name) {
      resultado.errores.push(`${n.nombre}: el nombre solo vino de Google y Google no permite copiarlo; agrégalo a mano en el admin`);
      continue;
    }
    const town = cut(n.pueblo, 80);
    const fotoWeb = (n.fotos ?? []).find((f) => f.fuente !== 'google_places' && f.puede_guardarse);
    const photoCredit = fotoWeb?.licencia_verificada === 'commons-v1' && fotoWeb.atribucion_url && fotoWeb.atribucion && fotoWeb.licencia && fotoWeb.licencia_url
      ? JSON.stringify({ v:'commons-v1', source:fotoWeb.atribucion_url, author:fotoWeb.atribucion, license:fotoWeb.licencia, licenseUrl:fotoWeb.licencia_url })
      : fotoWeb ? (fotoWeb.atribucion_url ?? fotoWeb.atribucion ?? null) : null;
    const fila = {
      id: `${(n.slug || 'negocio').slice(0, 46)}-${cand.id.replace(/-/g, '').slice(0, 12)}`,
      name,
      category: cand.ia?.categoria_pichea || CATEGORIA[n.categoria] || 'restaurantes',
      type: cut(String(v('tipo', n.tipo) ?? '').split(',')[0], 80) || TIPO[n.categoria] || 'Negocio',
      town,
      address: cut(v('direccion', n.direccion), 200) || town,
      about: cut(cand.ia?.descripcion, 600) || '', // Solo texto original escrito por la IA; nunca se copia de otros sitios.
      phone: cut(v('telefono', n.telefono), 30) || null,
      whatsapp: cut(n.whatsapp, 30) || null,
      website: cut(v('sitio_web', n.sitio_web), 200) || null,
      hours: cut(v('horario', n.horario), 300) || null,
      lat: n.coordenadas_fuente === 'web_oficial' && typeof n.latitud === 'number' ? n.latitud : null,
      lng: n.coordenadas_fuente === 'web_oficial' && typeof n.longitud === 'number' ? n.longitud : null,
      google_place_id: n.google_place_id ?? null,
      photo_url: fotoWeb?.url ?? null,
      photo_credit: photoCredit,
      bg: BGS[i % BGS.length],
      status: b.publicar === false ? 'pending' : 'approved',
      claimed: false,
      verified: false,
    };
    const { error: e1 } = await c.from('listings').insert(fila);
    if (e1) {
      resultado.errores.push(`${n.nombre}: ${e1.message}`);
      continue;
    }
    const { data: linked, error: linkError } = await c.from('import_candidates')
      .update({ estado: 'aprobado', listing_id: fila.id, revisado_por: uid, revisado_at: ahora })
      .eq('id', cand.id).eq('estado', 'pendiente').select('id');
    if (linkError || linked?.length !== 1) {
      resultado.errores.push(`${name}: la ficha se guardó, pero no se pudo vincular al importador (ID: ${fila.id}). Revisa esa ficha antes de volver a intentar.`);
      continue;
    }
    resultado.aprobados++;
    resultado.aprobados_ids.push(cand.id);
  }
  revalidatePath('/admin');
  revalidatePath('/');
  return NextResponse.json(resultado);
}
