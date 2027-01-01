import '@/components/pichea.css';
import TopBar from '@/components/TopBar';

import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Política de privacidad — Pichea',
  description: 'Qué información recoge Pichea, para qué la usa y cómo puedes pedir que se borre.',
  path: '/privacidad',
});

const CONTACT = 'picheapp@gmail.com';

export default function Privacidad() {
  return (
    <>
      <TopBar title="Privacidad" back="/perfil" heading={false} />
      <section className="section" style={{ paddingBottom: 24 }}>
        <div className="panel" style={{ gap: 12, lineHeight: 1.55 }}>
          <h1 style={{ fontSize: 22, margin: 0 }}>Política de privacidad de Pichea</h1>
          <p style={{ margin: 0, opacity: 0.7 }}>Última actualización: 18 de diciembre de 2026</p>

          <p>
            Pichea es un directorio de negocios, eventos, servicios y anuncios de Puerto Rico. Esta página explica qué
            información guardamos cuando usas Pichea, para qué la usamos y cómo puedes pedir que la borremos.
          </p>

          <section aria-labelledby="eliminar-cuenta">
            <h2 id="eliminar-cuenta" style={{ fontSize: 17, margin: '8px 0 0', scrollMarginTop: 80 }}>
              Eliminar mi cuenta de PICHEA
            </h2>
            <p><a href="/eliminar-cuenta">Iniciar una solicitud desde mi cuenta</a></p>
            <p>
              Para solicitar el borrado de tu cuenta de PICHEA y de los datos asociados,{' '}
              <a href={`mailto:${CONTACT}?subject=Eliminar%20mi%20cuenta%20de%20PICHEA`}>envía una solicitud por correo</a>{' '}
              desde la dirección que usas para entrar a PICHEA. Si el botón no abre tu correo, escríbenos a{' '}
              <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. No tienes que reinstalar la app ni iniciar sesión.
              No incluyas tu contraseña, códigos ni datos de tu tarjeta.
            </p>
            <p>Podemos pedirte que confirmes que la cuenta es tuya antes de tramitar la solicitud. Algunos datos pueden conservarse si la ley lo requiere.</p>
          </section>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Qué información guardamos</h2>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>
              <b>Tu cuenta:</b> tu email y tu nombre. Si entras con Google, recibimos de Google solo tu nombre, tu email y
              tu foto de perfil. No recibimos tu contraseña de Google ni acceso a tu correo, contactos o archivos.
            </li>
            <li>
              <b>Lo que publicas:</b> negocios, anuncios, eventos, reseñas, fotos, mensajes, favoritos, búsquedas guardadas,
              reservas y solicitudes de cotización que creas en Pichea.
            </li>
            <li>
              <b>Comunidad:</b> guardamos tus colecciones, visitas personales, preguntas, votos y seguidores. El perfil comunitario es opcional; si lo activas, tu nombre público, biografía y reseñas públicas estarán visibles. Las colecciones y visitas no son públicas. Las preguntas se publican cuando el negocio responde. Los archivos de clientes se guardan de forma privada hasta que se aprueban.
            </li>
            <li>
              <b>Turnos:</b> si entras a una lista de espera, el negocio recibe tu nombre y tamaño del grupo para atenderte. El estado de tu turno no es público.
            </li>
            <li>
              <b>Pagos:</b> si compras un plan o un boleto, el pago lo procesa Stripe. Pichea no guarda los números de tu
              tarjeta; solo guarda el monto, la fecha y si el pago se completó.
            </li>
            <li>
              <b>Tu ubicación:</b> solo si la permites en tu navegador, para mostrarte lugares cerca de ti. No la guardamos
              en tu cuenta.
            </li>
          </ul>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Para qué la usamos</h2>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>Para que puedas entrar a tu cuenta y usar las funciones de Pichea.</li>
            <li>Para mostrar lo que publicas a otros usuarios, como tus reseñas o tu negocio.</li>
            <li>Para enviarte avisos sobre tu cuenta, tus mensajes, reservas y publicaciones.</li>
            <li>Para mantener Pichea seguro y evitar abusos.</li>
          </ul>
          <p>No vendemos tu información ni la usamos para anuncios de terceros.</p>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Con quién se comparte</h2>
          <p>
            Usamos proveedores que guardan o procesan datos por nosotros: Supabase (base de datos y cuentas), Vercel
            (alojamiento del sitio), Google (si eliges entrar con Google) y Stripe (pagos). Solo reciben lo necesario para
            dar su servicio. También podemos compartir información si la ley lo exige.
          </p>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Tus opciones</h2>
          <p>
            Puedes editar o desactivar tu perfil comunitario, eliminar las colecciones, visitas y archivos de tus reseñas, y cancelar turnos activos desde tu cuenta. Los enlaces de archivos que ya estaban publicados pueden funcionar unos minutos después de ocultarlos. Para pedir una copia de tus datos o que borremos tu
            cuenta y lo que publicaste, escríbenos a <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </p>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Menores</h2>
          <p>Pichea no está dirigido a menores de 13 años y no recogemos a sabiendas información de ellos.</p>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Cambios</h2>
          <p>
            Si cambiamos esta política, actualizaremos la fecha de arriba. Si tienes preguntas, escríbenos a{' '}
            <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </p>
        </div>
      </section>
    </>
  );
}
