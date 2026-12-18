import { notFound } from 'next/navigation';
import ListingForm from '@/app/publicar/ListingForm';
import BusinessTabs from '@/app/negocio/[id]/BusinessTabs';
import { categories } from '@/lib/data';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false } };

/** Solo en vista previa: el registro y la reserva por pasos, sin iniciar sesión. En producción no existe. */
export default function DemoPasos() {
  if (process.env.VERCEL_ENV === 'production') notFound();
  return (
    <section className="section" style={{ display: 'flex', flexDirection: 'column', gap: 24, paddingBottom: 40 }}>
      <h1 style={{ margin: 0 }}>Demo: registro por pasos</h1>
      <ListingForm categories={categories.map((c) => ({ slug: c.slug, label: c.label, section: c.section }))} userId="demo" />
      <h1 style={{ margin: 0 }}>Demo: reserva por pasos</h1>
      <BusinessTabs
        listing={{
          id: 'demo',
          about: 'Barbería de demo',
          address: 'Calle 1, Bayamón',
          bg: '#000',
          bookable: true,
          mode: 'slot',
          slotMinutes: 30,
          openHour: 9,
          closeHour: 18,
          priceFrom: 15,
          extras: [{ name: 'Lavado', price: 5 }],
          resources: [{ id: 'r1', name: 'Carlos', kind: 'staff' }],
          services: [
            { name: 'Corte', price: 15, duration: '30 min' },
            { name: 'Corte y barba', price: 22, duration: '45 min' },
            { name: 'Diseño', price: null, description: 'Precio según el diseño' },
          ],
          onlinePay: true,
        }}
      />
    </section>
  );
}
