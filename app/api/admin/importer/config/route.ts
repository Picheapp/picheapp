// GET -> qué fuentes están activas. Google se prende solo cuando existe GOOGLE_PLACES_API_KEY.
import { NextResponse } from 'next/server';
import { adminId } from '@/lib/importer/admin';
import { claveGoogle } from '@/lib/importer/google';
import { CATEGORIAS } from '@/lib/buscador/platea';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!(await adminId())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  return NextResponse.json({
    fuentes: { platea: true, web: true, google: !!claveGoogle(), claude: false },
    categorias: Object.keys(CATEGORIAS),
  });
}
