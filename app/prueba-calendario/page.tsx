import { notFound } from 'next/navigation';
import AgendaCalendar from '@/components/AgendaCalendar';
import { local, minutes } from '@/lib/agenda/core';
import css from '@/components/agenda.module.css';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Calendario de prueba · Pichea' };

// Solo en vista previa: muestra el calendario con citas de ejemplo para revisarlo sin datos reales.
export default async function Page({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  if (process.env.VERCEL_ENV === 'production') notFound();
  const sp = await searchParams;
  const now = local(new Date());
  const day = /^\d{4}-\d\d-\d\d$/.test(sp.day || '') ? (sp.day as string) : now.slice(0, 10);
  const h = (t: string) => minutes(t);
  const people = [
    { id: 'p1', name: 'Patricia', color: '#e0567a', opens: h('10:00'), closes: h('18:00'), days: [1, 2, 3, 4, 5, 6] },
    { id: 'p2', name: 'Michael', color: '#3a7bd5', opens: h('09:00'), closes: h('17:00'), days: [1, 2, 3, 4, 5] },
    { id: 'p3', name: 'Andrea', color: '#2a9d8f', opens: h('12:00'), closes: h('20:00'), days: [0, 1, 2, 3, 4, 5, 6] },
  ];
  const v = (id: string, staff: string, client: string, service: string, a: string, b: string, state = 'confirmed', amount = 4500, paid = 0) => ({
    id, staff, client, service, start: h(a), end: h(b), state, amount, paid,
  });
  const visits = [
    v('a1', 'p2', 'John Doe', 'Hair Coloring', '09:00', '10:00', 'confirmed', 6000, 6000),
    v('a2', 'p1', 'Nancy Moore', 'Dazzle Dry Manicure', '10:00', '10:45', 'confirmed', 3500, 3500),
    v('a3', 'p1', 'Daniel Davis', 'Pedicure', '10:45', '11:30', 'confirmed', 4000, 4000),
    v('a4', 'p2', 'Andrew Lopez', 'Hair Coloring', '11:30', '13:30', 'confirmed', 9000, 9000),
    v('a5', 'p1', 'Sarah Jones', 'Nails Pro', '11:30', '13:30', 'confirmed', 7500, 2500),
    v('a6', 'p1', 'Almuerzo', '', '13:30', '14:15', 'block', 0, 0),
    v('a7', 'p1', 'Nancy Moore', 'Dazzle Dry Manicure', '14:15', '15:00', 'hold', 3500, 0),
    v('a8', 'p2', 'Steven Hall', 'Hot Towel Shave', '14:00', '15:00', 'confirmed', 3000, 3000),
    v('a9', 'p2', 'Luis Rivera', 'Corte y barba', '15:15', '16:15', 'done', 3500, 3500),
    v('a10', 'p3', 'María Torres', 'Gel Full Set', '12:30', '14:00', 'confirmed', 5500, 0),
    v('a11', 'p3', 'Carla Ortiz', 'Peeling', '15:00', '16:00', 'confirmed', 6500, 6500),
  ];
  const icon = 'M4 6h16v14H4zM8 3v6m8-6v6M4 11h16';
  return (
    <main className={css.box}>
      <header>
        <small>PICHEA · BOOKING PRO</small>
        <h1>Calendario de prueba</h1>
        <p>Citas de ejemplo para ver el diseño nuevo. Solo sale en la vista previa.</p>
      </header>
      <AgendaCalendar
        shop="demo"
        day={day}
        today={now.slice(0, 10)}
        nowMin={minutes(now.slice(11, 16))}
        basePath="/prueba-calendario"
        people={people}
        visits={visits}
        newHref="#"
        tabs={[
          { label: 'Calendario', href: '#', icon, on: true },
          { label: 'Equipo', href: '#', icon: 'M4 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m0-6a4 4 0 0 1 4 4v2M10 5a3 3 0 1 0 0 6 3 3 0 0 0 0-6m6 0a3 3 0 0 1 0 6' },
          { label: 'Servicios', href: '#', icon: 'M4 8h16v12H4zM9 8V5h6v3M4 13h16m-9 0v2h2v-2' },
          { label: 'Caja', href: '#', icon: 'M4 6h16v12H4zM4 10h16M7 15h4' },
          { label: 'Clientes', href: '#', icon: 'M5 4h14v16H5zM8 16c0-3 8-3 8 0m-4-9a2 2 0 1 0 0 4 2 2 0 0 0 0-4' },
        ]}
      />
    </main>
  );
}
