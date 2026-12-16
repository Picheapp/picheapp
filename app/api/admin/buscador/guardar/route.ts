// POST { negocios: Negocio[] } -> los guarda en Pichea como "pendientes" (sin publicar) para revisarlos en /admin.
import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { db } from '@/lib/auth';
import { esAdmin } from '@/lib/buscador/admin';
import type { Negocio } from '@/lib/buscador/tipos';

// Categorías del buscador -> categorías de Pichea
const CATEGORIA: Record<string, string> = {
  restaurantes: 'restaurantes',
  panaderias: 'restaurantes',
  cafes: 'restaurantes',
  heladerias: 'restaurantes',
  reposterias: 'restaurantes',
  chinchorros: 'restaurantes',
  'food-trucks': 'restaurantes',
  barras: 'vida-nocturna',
  'que-hacer': 'atracciones',
};
const TIPO: Record<string, string> = {
  restaurantes: 'Restaurante',
  panaderias: 'Panadería',
  cafes: 'Cafetería',
  heladerias: 'Heladería',
  reposterias: 'Repostería',
  chinchorros: 'Chinchorro',
  'food-trucks': 'Food truck',
  barras: 'Bar',
  'que-hacer': 'Atracción',
};
const BGS = ['#E4F2E7', '#E3EEF8', '#E0F4FA', '#F1E8FD', '#FFF4D6', '#FDE8D8', '#FCE7F3'];
const cut = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

export async function POST(req: Request) {
  if (!(await esAdmin())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const c = db();
  if (!c) return NextResponse.json({ error: 'La base de datos no está conectada.' }, { status: 500 });
  const { negocios } = (await req.json()) as { negocios: Negocio[] };
  let nuevos = 0;
  let repetidos = 0;
  for (const [i, n] of (negocios ?? []).slice(0, 200).entries()) {
    const name = cut(n.nombre, 120);
    const town = cut(n.pueblo, 80);
    if (!name) continue;
    const { data: ya } = await c.from('listings').select('id').ilike('name', name).eq('town', town).limit(1);
    if (ya && ya.length) {
      repetidos++;
      continue;
    }
    const slug = (n.slug || 'negocio').slice(0, 50);
    const { error } = await c.from('listings').insert({
      id: `${slug}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      category: CATEGORIA[n.categoria] || 'restaurantes',
      type: cut(n.tipo?.split(',')[0], 80) || TIPO[n.categoria] || 'Negocio',
      town,
      address: cut(n.direccion, 200) || town,
      about: '', // No copiamos descripciones de otros sitios: el dueño la escribe al reclamar.
      phone: cut(n.telefono, 30) || null,
      website: cut(n.sitio_web, 200) || null,
      hours: cut(n.horario, 300) || null,
      lat: typeof n.latitud === 'number' ? n.latitud : null,
      lng: typeof n.longitud === 'number' ? n.longitud : null,
      bg: BGS[i % BGS.length],
      status: 'pending',
      claimed: false,
      verified: false,
    });
    if (!error) nuevos++;
  }
  revalidatePath('/admin');
  return NextResponse.json({ nuevos, repetidos });
}
