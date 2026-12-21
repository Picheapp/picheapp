import { NextResponse } from 'next/server';
import { adminId } from '@/lib/importer/admin';

export async function GET() {
  if (!(await adminId())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  return NextResponse.json({ error: 'Fotos de Google no disponibles en el importador.' }, { status: 410 });
}
