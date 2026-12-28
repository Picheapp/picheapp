import '@/components/pichea.css';
import TopBar from '@/components/TopBar';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Contacto — Pichea',
  description: 'Escríbele a Pichea por correo para ayuda con la app, tu cuenta o una ficha.',
  path: '/contacto',
});

const CONTACT = 'picheapp@gmail.com';

export default function Contacto() {
  return (
    <>
      <TopBar title="Contacto" back="/" heading={false} />
      <section className="section" style={{ paddingBottom: 24 }}>
        <div className="panel" style={{ gap: 12, lineHeight: 1.55 }}>
          <h1 style={{ fontSize: 22, margin: 0 }}>Contacto</h1>
          <p>
            ¿Necesitas ayuda con Pichea, tu cuenta o una publicación? Escríbenos y cuéntanos qué pasó. No envíes
            contraseñas, códigos ni datos de tu tarjeta.
          </p>
          <p>
            Correo: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>
          </p>
          <p>
            <a className="cta" href={`mailto:${CONTACT}?subject=Contacto%20Pichea`} style={{ display: 'inline-flex', alignItems: 'center', minHeight: 44, padding: '0 16px' }}>
              Escribir a Pichea
            </a>
          </p>
          <p>
            También puedes leer <a href="/privacidad">Privacidad</a>, <a href="/terminos">Términos</a> y{' '}
            <a href="/sobre-nosotros">Sobre nosotros</a>.
          </p>
        </div>
      </section>
    </>
  );
}
