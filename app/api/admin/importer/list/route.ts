// GET ?tipo=pendientes|historial
import { NextResponse } from 'next/server';
import { db } from '@/lib/auth';
import { adminId } from '@/lib/importer/admin';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!(await adminId())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const c = db();
  if (!c) return NextResponse.json({ error: 'La base de datos no está conectada.' }, { status: 500 });
  const tipo = new URL(req.url).searchParams.get('tipo');
  if (tipo === 'historial') {
    const { data, error } = await c.from('import_jobs').select('*').order('created_at', { ascending: false }).limit(50);
    return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json(data ?? []);
  }
  const { data, error } = await c.from('import_candidates').select('*').in('estado', ['pendiente', 'repetido']).order('created_at', { ascending: false }).limit(300);
  return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json(data ?? []);
}
