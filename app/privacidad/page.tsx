import Link from 'next/link';
import '@/components/pichea.css';
import TopBar from '@/components/TopBar';
import { getSession } from '@/lib/auth';
import { submitPrivacyRequest } from '@/app/actions/privacy';

export const metadata = {
  title: 'Política de privacidad — Pichea',
  description: 'Qué información recoge Pichea, para qué la usa y cómo puedes pedir una copia o el borrado de tus datos.',
};

const CONTACT = 'picheapp@gmail.com';

export default async function Privacidad({ searchParams }: { searchParams: Promise<{ solicitud?: string; error?: string; reciente?: string }> }) {
  const [session, params] = await Promise.all([getSession(), searchParams]);
  return (
    <>
      <TopBar title="Privacidad" back="/perfil" />
      <section className="section" style={{ paddingBottom: 24 }}>
        <div className="panel privacy-page" style={{ gap: 12, lineHeight: 1.55 }}>
          <h1 style={{ fontSize: 22, margin: 0 }}>Política de privacidad de Pichea</h1>
          <p className="sub">Última actualización: 17 de diciembre de 2026</p>
          <p>Pichea es un directorio de negocios, eventos, servicios y anuncios de Puerto Rico. Esta página explica qué información guardamos cuando usas Pichea, para qué la usamos y cómo puedes pedir una copia o el borrado de tus datos.</p>

          <h2>Qué información guardamos</h2>
          <ul>
            <li><b>Tu cuenta:</b> tu email y nombre. Si entras con Google, recibimos tu nombre, email y foto de perfil; no recibimos tu contraseña de Google ni acceso a tu correo, contactos o archivos.</li>
            <li><b>Lo que publicas:</b> negocios, anuncios, eventos, reseñas, fotos, mensajes, favoritos, búsquedas guardadas, reservas y solicitudes de cotización.</li>
            <li><b>Pagos:</b> Stripe procesa los pagos. Pichea guarda el monto, la fecha y el estado del pago, no el número de tu tarjeta.</li>
            <li><b>Ubicación:</b> si la permites en el navegador, se usa para mostrar lugares cercanos; no la guardamos en tu cuenta.</li>
          </ul>

          <h2>Para qué la usamos</h2>
          <ul>
            <li>Para iniciar sesión y ofrecer las funciones de Pichea.</li>
            <li>Para mostrar publicaciones, reseñas y perfiles a otros usuarios.</li>
            <li>Para enviarte avisos sobre tu cuenta, mensajes, reservas y publicaciones.</li>
            <li>Para mantener Pichea seguro y evitar abusos.</li>
          </ul>
          <p>No vendemos tu información ni la usamos para anuncios de terceros.</p>

          <h2>Con quién se comparte</h2>
          <p>Usamos Supabase (base de datos y cuentas), Vercel (alojamiento), Google (si eliges entrar con Google o cuando cargas reseñas de Google en una ficha) y Stripe (pagos) para prestar el servicio. Al solicitar reseñas, Pichea consulta Google Places y muestra contenido de Google Maps con atribución; el uso de esa función está sujeto a las <Link href="/terminos">Condiciones de uso de Pichea</Link>, los <a href="https://cloud.google.com/maps-platform/terms" target="_blank" rel="noopener noreferrer">términos de Google Maps Platform</a> y la <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Política de privacidad de Google</a>. También podemos compartir información cuando la ley lo exige.</p>

          <h2 id="solicitud">Solicitar una copia o el borrado de tus datos</h2>
          <p>Registra una solicitud desde tu cuenta. El equipo revisará tu identidad y el alcance antes de responder; enviar una solicitud no borra datos automáticamente. También puedes escribir a <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
          {params.solicitud && (
            <div className="info privacy-notice" role="status">
              Solicitud registrada con referencia #{params.solicitud}. El equipo de Pichea la revisará. No se han borrado datos automáticamente.
            </div>
          )}
          {params.reciente && <div className="info privacy-notice" role="status">Ya registraste una solicitud de este tipo durante las últimas 24 horas. Si necesitas ayuda, escribe a <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</div>}
          {params.error && <div className="info privacy-notice error" role="alert">No se pudo registrar la solicitud. Inténtalo otra vez o escribe a <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</div>}
          {session ? (
            <form action={submitPrivacyRequest} className="privacy-request-form">
              <fieldset>
                <legend>¿Qué necesitas?</legend>
                <label><input type="radio" name="kind" value="copy" required /> Pedir una copia de mis datos</label>
                <label><input type="radio" name="kind" value="delete" required /> Pedir el borrado de mi cuenta y datos asociados</label>
              </fieldset>
              <button className="cta" type="submit">Registrar solicitud</button>
            </form>
          ) : (
            <div className="privacy-login">
              <p>Inicia sesión para registrar una solicitud vinculada a tu cuenta.</p>
              <Link className="btn-s" href="/entrar?next=%2Fprivacidad%23solicitud">Entrar a mi cuenta</Link>
            </div>
          )}

          <h2>Menores</h2>
          <p>Pichea no está dirigido a menores de 13 años y no recoge a sabiendas información de ellos.</p>
          <h2>Cambios y preguntas</h2>
          <p>Si actualizamos esta política, cambiaremos la fecha de arriba. Para preguntas, escríbenos a <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
        </div>
      </section>
    </>
  );
}
