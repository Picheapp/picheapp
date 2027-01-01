import '@/components/pichea.css';
import TopBar from '@/components/TopBar';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Términos y condiciones — Pichea',
  description: 'Condiciones de uso del directorio Pichea, las cuentas, los planes y los boletos.',
  path: '/terminos',
});

const CONTACT = 'picheapp@gmail.com';

export default function Terminos() {
  return (
    <>
      <TopBar title="Términos" back="/" heading={false} />
      <section className="section" style={{ paddingBottom: 24 }}>
        <div className="panel" style={{ gap: 12, lineHeight: 1.55 }}>
          <h1 style={{ fontSize: 22, margin: 0 }}>Términos y condiciones de Pichea</h1>
          <p style={{ margin: 0, opacity: 0.7 }}>Borrador para revisión legal · 28 de diciembre de 2026</p>
          <p>
            Este texto es un borrador de plantilla. No sustituye una revisión legal. Pichea es un directorio de negocios,
            eventos, servicios y anuncios de Puerto Rico.
          </p>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Uso del directorio</h2>
          <p>
            Puedes buscar fichas, eventos, noticias y anuncios publicados en Pichea. La información puede venir de negocios,
            de fuentes públicas o de Pichea. Confirma horarios, precios y disponibilidad directo con el negocio o con la
            fuente del evento.
          </p>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Cuentas</h2>
          <p>
            Para publicar, guardar favoritos o comprar, puedes crear una cuenta. Si entras con Google, recibimos tu nombre,
            tu email y tu foto de perfil. Eres responsable de lo que hagas con tu cuenta. Puedes pedir que la borremos
            desde <a href="/privacidad#eliminar-cuenta">Privacidad</a> o escribiendo a{' '}
            <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </p>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Planes y boletos</h2>
          <p>
            Algunos planes de negocio y boletos de eventos se pagan con Stripe. Pichea no guarda el número de tu tarjeta.
            El precio y lo que incluye cada plan se muestran antes de pagar.
          </p>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Reembolsos</h2>
          <p>
            [TODO: el dueño debe completar la política de reembolsos de planes y boletos con revisión legal. Mientras
            tanto, escribe a {CONTACT} si necesitas ayuda con un pago.]
          </p>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Contenido y fichas</h2>
          <p>
            Si publicas un negocio, un evento, una reseña o un anuncio, confirmas que tienes derecho a hacerlo y que la
            información es tuya o puedes usarla. Pichea puede ocultar contenido falso, ofensivo o que infrinja derechos de
            otra persona. Las fotos de Wikimedia Commons u otras fuentes conservan el crédito que aparece en la ficha.
          </p>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Responsabilidad</h2>
          <p>
            Pichea muestra información de terceros. No garantizamos que cada ficha esté completa o al día. En la medida en
            que la ley lo permita, Pichea no responde por acuerdos, visitas o compras que hagas directo con un negocio o
            con una boletería externa.
          </p>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Contacto</h2>
          <p>
            Si tienes preguntas sobre estos términos, escríbenos a <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. También
            puedes leer la <a href="/privacidad">política de privacidad</a>.
          </p>
        </div>
      </section>
    </>
  );
}
