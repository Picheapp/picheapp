import SubShell from '@/components/panel/SubShell';
import Link from 'next/link';
import { db, requireAdmin } from '@/lib/auth';
import { auditSearch, listingHealth } from '@/lib/listing-health';
import s from './listing-review.module.css';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Revisar fichas publicadas — Pichea', robots: { index: false, follow: false } };

const PATH = '/admin/revisar-fichas';
const PAGE_SIZE = 24;
const MISSING_COVER = 'photo_url.is.null,photo_url.eq.""';

type Row = Parameters<typeof listingHealth>[0] & { id: string };

function pageLink(page: number, q: string, missingOnly: boolean) {
  const sp = new URLSearchParams({ vista: missingOnly ? 'missing' : 'all', p: String(page) });
  if (q) sp.set('q', q);
  return PATH + '?' + sp.toString();
}

export default async function ListingReview({ searchParams }: { searchParams: Promise<{ vista?: string; q?: string; p?: string }> }) {
  await requireAdmin(PATH);
  const { q, page, missingOnly } = auditSearch(await searchParams);
  const c = db();
  let rows: Row[] = [];
  let count = 0;
  let failed = !c;
  let publishedCount: number | null = null;
  let missingCount: number | null = null;

  if (c) {
    let query = c.from('listings').select('id,name,town,photo_url,gallery,phone,whatsapp,hours,week_hours,website,google_place_id', { count: 'exact' }).eq('status', 'approved');
    if (missingOnly) query = query.or(MISSING_COVER);
    if (q) query = query.ilike('name', `%${q}%`);
    const offset = (page - 1) * PAGE_SIZE;
    const countOnly = () => c.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'approved');
    const [result, published, missing] = await Promise.all([
      query.order('name').order('id').range(offset, offset + PAGE_SIZE - 1),
      q || missingOnly ? countOnly() : null,
      q || !missingOnly ? countOnly().or(MISSING_COVER) : null,
    ]);
    failed = Boolean(result.error);
    rows = (result.data || []) as Row[];
    count = result.count ?? 0;
    publishedCount = published ? published.count : result.count;
    missingCount = missing ? missing.count : result.count;
  }

  return <SubShell base="/admin" tab="negocios" title="Revisar fichas publicadas" subtitle="Encuentra fichas sin foto, horario o teléfono" back="/admin?tab=negocios">
    <section className={`section ${s.wrap}`}>
      <div className={s.intro}>
        <span>DIRECTORIO · SOLO ADMIN</span>
        <h2>Encuentra fichas que necesitan atención</h2>
        <p>Publicada en Pichea no significa que el negocio siga abierto. Contrasta el nombre, el pueblo y la dirección con el negocio o una fuente reciente antes de editar.</p>
      </div>
      <div className={s.refresh}>
        <dl className={s.totals}>
          <div><dt>Fichas publicadas</dt><dd>{publishedCount?.toLocaleString('es-PR') ?? '—'}</dd></div>
          <div><dt>Sin portada guardada</dt><dd>{missingCount?.toLocaleString('es-PR') ?? '—'}</dd></div>
        </dl>
        <form action={PATH} method="get">
          <input type="hidden" name="vista" value="all" />
          <button type="submit" className="btn-s">Actualizar revisión de todas las fichas</button>
          <p>Vuelve a leer los datos de Pichea. No cambia fichas ni consulta Google en lote.</p>
        </form>
      </div>
      <form action={PATH} method="get" className={s.filters}>
        <label>Nombre del negocio<input type="search" name="q" defaultValue={q} maxLength={120} placeholder="Ej. Panadería La Plaza" /></label>
        <label>Mostrar<select name="vista" defaultValue={missingOnly ? 'missing' : 'all'}>
          <option value="missing">Sin portada guardada</option><option value="all">Todas las fichas publicadas</option>
        </select></label>
        <button type="submit" className="btn-s">Aplicar filtros</button>
      </form>
      <p className={s.hint}>Buscar foto solo abre resultados. Confirma que sea el local correcto y que haya permiso para usar la imagen. El dueño sigue subiendo su propia foto desde su panel.</p>
      {failed ? <p className={s.empty}>No se pudo leer el directorio. Intenta actualizar.</p> : <>
        <p className={s.count}>{count.toLocaleString('es-PR')} {count === 1 ? 'ficha' : 'fichas'} {missingOnly ? 'sin portada guardada' : 'publicadas'}{q ? ` para «${q}»` : ''}.</p>
        {!rows.length && <p className={s.empty}>No hay fichas en esta página. <Link href={pageLink(1, q, false)}>Ver todas las publicadas</Link>.</p>}
        <div className={s.grid}>
          {rows.map(row => {
            const checks = listingHealth(row);
            const id = encodeURIComponent(row.id);
            return <article key={row.id} className={s.card}>
              <div><h3>{row.name}</h3><p>{row.town || 'Pueblo no guardado'}</p></div>
              <dl className={s.signals}>
                <div><dt>Estado del negocio</dt><dd>{checks.businessStatus}</dd></div>
                <div><dt>Portada</dt><dd>{checks.hasCover ? 'Guardada' : 'Falta'}{checks.galleryCount > 0 && ` · ${checks.galleryCount} en galería`}</dd></div>
                <div><dt>Horario</dt><dd>{checks.hasHours ? 'Guardado' : 'Falta'}</dd></div>
                <div><dt>Teléfono o WhatsApp</dt><dd>{checks.hasContact ? 'Guardado' : 'Falta'}</dd></div>
              </dl>
              <div className={s.actions}>
                <a href={checks.maps} target="_blank" rel="noreferrer" aria-label={`Buscar estado de ${row.name} en Google Maps`}>Buscar estado en Maps ↗</a>
                <a href={checks.images} target="_blank" rel="noreferrer" aria-label={`Buscar fotos de ${row.name}`}>Buscar foto ↗</a>
                {checks.website && <a href={checks.website} target="_blank" rel="noreferrer">Web guardada ↗</a>}
                <Link href={`/negocio/${id}`} prefetch={false}>Ver ficha pública</Link>
                <Link href={`/panel/editar/${id}`} prefetch={false}>Editar ficha</Link>
              </div>
            </article>;
          })}
        </div>
        {(page > 1 || count > page * PAGE_SIZE) && <nav className={s.pager} aria-label="Páginas de revisión">
          {page > 1 && <Link href={pageLink(page - 1, q, missingOnly)}>← Anterior</Link>}
          <span>Página {page}</span>
          {count > page * PAGE_SIZE && page < 10_000 && <Link href={pageLink(page + 1, q, missingOnly)}>Siguiente →</Link>}
        </nav>}
      </>}
    </section>
  </SubShell>;
}
