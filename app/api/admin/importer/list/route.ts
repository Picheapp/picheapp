// GET ?tipo=pendientes|historial
import { NextResponse } from 'next/server';
import { db } from '@/lib/auth';
import { prepararDatos } from '@/lib/importer/reglas';
import { adminId } from '@/lib/importer/admin';

// Trabajo largo: no depende del límite corto del resto del sitio.
export const maxDuration = 300;

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!(await adminId())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const c = db();
  if (!c) return NextResponse.json({ error: 'La base de datos no está conectada.' }, { status: 500 });
  const tipo = new URL(req.url).searchParams.get('tipo');
  if (tipo === 'estadisticas') {
    const estados = ['pendiente', 'repetido', 'aprobado', 'rechazado'] as const;
    const rows = await Promise.all(estados.map((estado) => c.from('import_candidates')
      .select('id', { count: 'exact', head: true }).eq('estado', estado).not('solo_google', 'cs', '{nombre}')));
    if (rows.some((r) => r.error || r.count === null)) return NextResponse.json({ error: 'No se pudieron cargar las estadísticas.' }, { status: 500 });
    const [pendientes, repetidos, aprobados, rechazados] = rows.map((r) => r.count ?? 0);
    return NextResponse.json({ pendientes, repetidos, aprobados, rechazados });
  }
  if (tipo === 'historial') {
    const { data, error } = await c.from('import_jobs').select('*').order('created_at', { ascending: false }).limit(50);
    return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json(data ?? []);
  }
  const { data, error } = await c.from('import_candidates').select('*').in('estado', ['pendiente', 'repetido']).not('solo_google', 'cs', '{nombre}').order('created_at', { ascending: false }).limit(300);
  return error ? NextResponse.json({ error: 'No se pudo cargar la bandeja.' }, { status: 500 }) : NextResponse.json((data ?? []).map((c) => {
    const datos = prepararDatos({ ...c.datos, solo_google: c.solo_google });
    // Las fichas anteriores pueden tener coordenadas que venían de un enlace de Maps.
    if (datos.coordenadas_fuente !== 'web_oficial') {
      delete datos.latitud; delete datos.longitud;
    }
    return { ...c, telefono: datos.telefono ?? null, sitio_web: datos.sitio_web ?? null, datos };
  }));
}
