import Link from 'next/link';
import { enabled, sql, pathFor, withConnection } from '@/lib/agenda/server';
import css from '@/components/agenda.module.css';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Booking Pro · Pichea' };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = String((await searchParams).q || '')
    .trim()
    .slice(0, 80);
  const shops = enabled()
    ? await withConnection(async () => sql()`select l.id,l.name,l.town from agenda.shop s join public.listings l on l.id=s.id and s.owner=l.owner_id where s.enabled and l.bookable and l.status='approved' and strpos(lower(concat_ws(' ',l.name,l.town)),lower(${q}))>0 order by l.name limit 100`)
    : [];
  return (
    <main className={css.box}>
      <header>
        <small>PICHEA CONNECT</small>
        <h1>Booking Pro</h1>
        <p>Citas y servicios en Puerto Rico</p>
      </header>
      <article>
        <h2>¿Tienes un negocio?</h2>
        <p>Configura tu equipo, servicios y horarios. Activa la agenda en tu ficha para recibir citas.</p>
        <Link className={css.primary} href="/panel/agenda">
          Gestionar mi agenda →
        </Link>
      </article>
      <h2>Reserva tu cita</h2>
      <form method="get" className={css.row}>
        <label>
          Negocio o pueblo
          <input name="q" defaultValue={q} maxLength={80} placeholder="Busca por nombre o pueblo" />
        </label>
        <button>Buscar</button>
      </form>
      {!shops.length && (
        <article>
          <p>
            {q
              ? 'No encontramos agendas con esa búsqueda.'
              : 'Todavía no hay negocios con Booking Pro activo. Puedes consultar las reservas disponibles en el directorio.'}
          </p>
          <Link href={q ? '/booking-pro' : '/buscar'}>
            {q ? 'Ver todas las agendas' : 'Explorar negocios'} →
          </Link>
        </article>
      )}
      {shops.map((l) => (
        <article key={l.id}>
          <h3>{l.name}</h3>
          <p>{l.town}</p>
          <Link className={css.primary} href={pathFor(l.id)}>
            Ver horarios y reservar
          </Link>
        </article>
      ))}
      <p>
        <Link href="/">← Inicio</Link>
      </p>
    </main>
  );
}
