// GET ?foto=places/X/photos/Y&w=600 -> redirige a la foto de Google (solo admins; cuenta en el tope gratis).
import { NextResponse } from 'next/server';
import { adminId } from '@/lib/importer/admin';
import { urlFoto } from '@/lib/importer/google';

export async function GET(req: Request) {
  if (!(await adminId())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const u = new URL(req.url);
  try {
    return NextResponse.redirect(await urlFoto(u.searchParams.get('foto') ?? '', Number(u.searchParams.get('w') ?? 600)), 302);
  } catch (e) {
    return NextResponse.json({ error: String(e instanceof Error ? e.message : e) }, { status: 502 });
  }
}
