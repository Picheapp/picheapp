import '@/components/pichea.css';
import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Sobre nosotros — Pichea',
  description: 'Pichea es el directorio de negocios, restaurantes, playas, eventos y noticias de Puerto Rico.',
  path: '/sobre-nosotros',
});

export default function SobreNosotros() {
  return (
    <>
      <TopBar title="Sobre nosotros" back="/" heading={false} />
      <section className="section" style={{ paddingBottom: 24 }}>
        <div className="panel" style={{ gap: 12, lineHeight: 1.55 }}>
          <h1 style={{ fontSize: 22, margin: 0 }}>Sobre Pichea</h1>
          <p>
            Pichea es un directorio y marketplace de Puerto Rico. En picheapp.com puedes buscar negocios, restaurantes,
            playas, servicios, alquileres, eventos y clasificados, y ver noticias y Pichea TV.
          </p>
          <p>
            El sitio está en español y también se puede usar en inglés. Puedes instalar Pichea en el teléfono como app
            web. Hay cuentas para guardar favoritos, publicar y administrar un negocio.
          </p>
          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Qué encuentras</h2>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>Fichas de negocios y lugares, con mapa cuando hay ubicación.</li>
            <li>Cartelera y eventos, con enlace a la fuente cuando el boleto no se vende en Pichea.</li>
            <li>
              <Link href="/noticias">Noticias de Puerto Rico</Link> y <Link href="/tv">Pichea TV</Link>.
            </li>
            <li>
              <Link href="/market">Market</Link>, clasificados y servicios.
            </li>
          </ul>
          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Historia</h2>
          <p>
            [TODO: el dueño debe añadir aquí la historia del fundador o del equipo. No hay nombres, fechas de fundación ni
            cargos confirmados en el sitio público para completar este párrafo.]
          </p>
          <p>
            Contacto: <a href="mailto:picheapp@gmail.com">picheapp@gmail.com</a>. Más detalle en{' '}
            <Link href="/contacto">Contacto</Link>.
          </p>
        </div>
      </section>
    </>
  );
}
