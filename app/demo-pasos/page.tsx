import type { ComponentProps } from 'react';
import { notFound } from 'next/navigation';
import ListingForm from '@/app/publicar/ListingForm';
import BusinessTabs from '@/app/negocio/[id]/BusinessTabs';
import { marketingProfile } from '@/lib/ai-business-booking';
import { categories } from '@/lib/data';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false } };

/** Solo en vista previa: el registro y la reserva por pasos, sin iniciar sesión. En producción no existe. */
const servicios = [
  { name: 'Corte', price: 15, duration: '30 min' },
  { name: 'Corte y barba', price: 22, duration: '45 min' },
  { name: 'Diseño', price: null, description: 'Precio según el diseño' },
];
const tipos: Record<string, Partial<ComponentProps<typeof BusinessTabs>['listing']>> = {
  mesa: { category: 'restaurantes', mode: 'slot', openHour: 11, closeHour: 22 },
  estadia: { category: 'hospedaje', mode: 'range', priceDay: 120, priceWeekend: 150, extras: [{ name: 'Limpieza', price: 40 }] },
  renta: { category: 'botes', mode: 'range', priceDay: 300 },
  experiencia: { category: 'tours', mode: 'day', priceFrom: 45 },
  cita: { category: 'barberias', mode: 'slot', slotMinutes: 30, services: servicios, extras: [{ name: 'Lavado', price: 5 }], resources: [{ id: 'r1', name: 'Carlos', kind: 'persona' }], onlinePay: true },
  visita: { category: 'plomero', mode: 'day' },
  consulta: { category: 'abogado', mode: 'slot' },
  agencia: { id: marketingProfile, category: 'servicios-digitales', mode: 'day' },
};

export default async function DemoPasos({ searchParams }: { searchParams: Promise<{ tipo?: string }> }) {
  if (process.env.VERCEL_ENV === 'production') notFound();
  const { tipo } = await searchParams;
  const one = tipo && Object.prototype.hasOwnProperty.call(tipos, tipo) ? tipo : null;
  return (
    <section className="section" style={{ display: 'flex', flexDirection: 'column', gap: 24, paddingBottom: 40 }}>
      {!one && <>
        <h1 style={{ margin: 0 }}>Demo: registro por pasos</h1>
        <ListingForm categories={categories.map((c) => ({ slug: c.slug, label: c.label, section: c.section }))} userId="demo" />
      </>}
      <nav style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>{Object.keys(tipos).map((t) => <a key={t} href={`?tipo=${t}`} style={{ textDecoration: 'underline' }}>{t}</a>)}</nav>
      <BusinessTabs key={one || 'cita'} showDetails={false} listing={{ id: 'demo', about: 'Texto de ejemplo del negocio.', address: 'Calle 1, Bayamón', bg: '#000', bookable: true, openHour: 9, closeHour: 18, ...tipos[one || 'cita'] }} />
    </section>
  );
}
