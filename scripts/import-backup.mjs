// Completa los negocios que vinieron del Pichea viejo (respaldo de Listeo, enero 2025):
// sube su galería de fotos a Supabase Storage y llena solo los campos que están vacíos
// (horario, redes, web, video, teléfono, GPS). Nunca toca un negocio reclamado ni
// sobrescribe lo que un dueño ya editó. También añade los negocios publicados que faltan.
// Es idempotente y nunca rompe el build.
import postgres from 'postgres';
import { createClient } from '@supabase/supabase-js';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

const DIR = new URL('../data/backup-import/', import.meta.url);
const BUCKET = 'listing-photos';
const dbUrl = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL || '';
const supaUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supaKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';

const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif' };
const empty = (v) => v === null || v === undefined || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);

async function main() {
  if (!dbUrl || !supaUrl || !supaKey) { console.log('[import-backup] Faltan variables; se omite.'); return; }
  const items = JSON.parse(readFileSync(new URL('listings.json', DIR), 'utf8'));
  const sql = postgres(dbUrl, { ssl: process.env.IMPORT_NO_SSL ? false : 'require', max: 1, prepare: false });
  const supa = createClient(supaUrl, supaKey, { auth: { persistSession: false } });
  const stats = { completados: 0, campos: 0, fotos: 0, nuevos: 0, reclamados: 0, noEncontrados: 0, errores: 0 };
  try {
    for (const it of items) {
      try {
        // 1) Fotos: súbelas a Storage (upsert, así repetir el build no duplica nada)
        const urls = [];
        const fdir = new URL(`fotos/${it.id}/`, DIR);
        if (existsSync(fdir)) {
          for (const f of readdirSync(fdir).sort()) {
            const ext = f.split('.').pop().toLowerCase();
            if (!MIME[ext]) continue;
            const path = `respaldo/${it.id}/${f}`;
            const { error } = await supa.storage.from(BUCKET).upload(path, readFileSync(new URL(f, fdir)), { contentType: MIME[ext], upsert: true });
            if (error) { console.log('[import-backup] Foto', path, error.message); continue; }
            urls.push({ file: f, url: supa.storage.from(BUCKET).getPublicUrl(path).data.publicUrl });
            stats.fotos++;
          }
        }
        const cover = (urls.find((u) => u.file.startsWith('cover')) || urls.find((u) => !u.file.startsWith('logo')) || urls[0])?.url || null;
        const gallery = urls.filter((u) => !u.file.startsWith('logo')).map((u) => u.url);

        const [row] = await sql`select * from public.listings where id = ${it.id}`;
        if (!row) {
          if (!it.new) { stats.noEncontrados++; continue; }
          // 2) Negocio que falta: se crea aprobado y sin reclamar
          await sql`
            insert into public.listings (id, name, type, category, town, address, about, phone, whatsapp, website,
              instagram, facebook, tiktok, video_url, hours, week_hours, features, gallery, photo_url, lat, lng,
              google_place_id, verified, claimed, status, bg)
            values (${it.id}, ${it.name}, ${it.type}, ${it.category}, ${it.town || ''}, ${it.address || ''}, ${it.about || ''},
              ${it.phone}, ${it.whatsapp}, ${it.website}, ${it.instagram}, ${it.facebook}, ${it.tiktok}, ${it.video_url},
              ${it.hours}, ${it.week_hours ? sql.json(it.week_hours) : null}, ${it.features || []}, ${gallery}, ${cover},
              ${it.lat}, ${it.lng}, ${it.google_place_id}, ${Boolean(it.verified)}, false, 'approved', ${it.bg || '#E3EEF8'})
            on conflict (id) do nothing`;
          stats.nuevos++;
          continue;
        }
        if (row.claimed || row.owner_id) { stats.reclamados++; continue; }

        // 3) Negocio existente: llena solo lo vacío
        const set = {};
        const fill = (col, val) => { if (col in row && empty(row[col]) && !empty(val)) set[col] = val; };
        fill('photo_url', cover);
        // Si ya tiene foto principal, la portada del respaldo suele ser esa misma: no la repitas en la galería
        fill('gallery', empty(row.photo_url) ? gallery : gallery.filter((u) => u !== cover));
        fill('about', it.about);
        fill('address', it.address);
        fill('phone', it.phone);
        fill('whatsapp', it.whatsapp);
        fill('website', it.website);
        fill('instagram', it.instagram);
        fill('facebook', it.facebook);
        fill('tiktok', it.tiktok);
        fill('video_url', it.video_url);
        fill('hours', it.hours);
        fill('features', it.features);
        fill('google_place_id', it.google_place_id);
        if ('week_hours' in row && empty(row.week_hours) && it.week_hours) set.week_hours = sql.json(it.week_hours);
        if (row.lat == null && row.lng == null && it.lat != null && it.lng != null) { set.lat = it.lat; set.lng = it.lng; }
        const cols = Object.keys(set);
        if (cols.length) {
          await sql`update public.listings set ${sql(set, cols)} where id = ${it.id}`;
          stats.completados++; stats.campos += cols.length;
        }
      } catch (e) {
        stats.errores++;
        if (stats.errores <= 5) console.log('[import-backup] Error con', it.id, e.message);
      }
    }
    console.log(`[import-backup] Negocios completados ${stats.completados} (${stats.campos} campos), fotos subidas ${stats.fotos}, ` +
      `nuevos ${stats.nuevos}, reclamados sin tocar ${stats.reclamados}, no encontrados ${stats.noEncontrados}, errores ${stats.errores} (de ${items.length}).`);
  } finally {
    await sql.end({ timeout: 5 });
  }
}
main().catch((e) => console.log('[import-backup] Omitido:', e.message)).finally(() => process.exit(0));
