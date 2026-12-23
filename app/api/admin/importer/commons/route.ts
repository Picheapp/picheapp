import { NextResponse } from 'next/server';
import { adminId } from '@/lib/importer/admin';
import { getCommonsPhoto } from '@/lib/importer/commons-photo';

export async function POST(req: Request) {
  if (!(await adminId())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const body = await req.json().catch(() => null);
  try {
    const photo = await getCommonsPhoto(body?.url);
    if (!photo) return NextResponse.json({ error: 'No encontramos una foto con autor y licencia comercial admitida. Usa el enlace de la página File: de Commons.' }, { status: 422 });
    return NextResponse.json({ photo });
  } catch {
    return NextResponse.json({ error: 'No se pudo verificar la foto con Wikimedia Commons. No se guardó nada.' }, { status: 503 });
  }
}
