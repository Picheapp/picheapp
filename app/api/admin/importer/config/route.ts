// GET -> qué fuentes están activas. Google se prende cuando existe GOOGLE_PLACES_API_KEY; Claude usa el AI Gateway de Vercel.
import { NextResponse } from 'next/server';
import { adminId } from '@/lib/importer/admin';
import { claveGoogle, usoGoogle } from '@/lib/importer/google';
import { CATEGORIAS } from '@/lib/buscador/platea';
import { categories } from '@/lib/data';
import { iaDisponible } from '@/lib/importer/ia';

// Trabajo largo: no depende del límite corto del resto del sitio.
export const maxDuration = 300;

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await adminId())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  return NextResponse.json({
    fuentes: { platea: true, web: true, google: !!claveGoogle(), claude: iaDisponible(), gpt: iaDisponible() },
    cuota_google: claveGoogle() ? await usoGoogle() : null,
    categorias: [...new Set([...Object.keys(CATEGORIAS), ...categories.map((c) => c.slug)])],
  });
}
