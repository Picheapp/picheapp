import { db } from '@/lib/auth';
import { AREAS_SCHEMA } from '@/lib/areas-db-schema';

let ready = false;

/** Se asegura de que exista listings.modules. La crea la primera vez. */
export async function ensureAreasColumn(): Promise<string | null> {
  if (ready) return null;
  const c = db();
  if (!c) return 'Falta la conexión a la base de datos.';
  const probe = await c.from('listings').select('modules').limit(1);
  if (!probe.error) {
    ready = true;
    return null;
  }
  const msg = probe.error.message || '';
  if (!(probe.error.code === '42703' || probe.error.code === 'PGRST204' || /modules/.test(msg))) return msg;
  const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL || process.env.DATABASE_URL || '';
  if (!url) return 'No hay conexión a la base de datos (POSTGRES_URL).';
  const { default: postgres } = await import('postgres');
  const clean = url.replace(/[?&]sslmode=[^&]*/g, '').replace(/[?&]supa=[^&]*/g, '');
  const sql = postgres(clean, { ssl: 'require', max: 1, prepare: false, connect_timeout: 20 });
  try {
    await sql.unsafe(AREAS_SCHEMA);
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  } finally {
    await sql.end({ timeout: 2 }).catch(() => {});
  }
  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 800));
    const again = await c.from('listings').select('modules').limit(1);
    if (!again.error) {
      ready = true;
      return null;
    }
  }
  return 'La columna se creó. Intenta otra vez en unos segundos.';
}
