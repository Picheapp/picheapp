import Link from 'next/link';
import { Suspense } from 'react';
import TopBar from '@/components/TopBar';
import AuthForm from '../entrar/AuthForm';
import { getSession } from '@/lib/auth';
import { hasSupabase } from '@/lib/supabase/env';

export const metadata = {
  title: 'Pichea para negocios | Más clientes locales en Puerto Rico',
  description: 'Publica o reclama tu negocio, actualiza tu perfil y atiende clientes desde Pichea.',
};
export const dynamic = 'force-dynamic';

const BENEFITS = [
  ['⌕', 'Que te encuentren', 'Aparece en búsquedas por categoría y pueblo, y en el mapa de Pichea.'],
  ['✦', 'Un perfil que puedes actualizar', 'Comparte fotos, horarios, servicios, precios, ofertas y enlaces.'],
  ['↗', 'Contacto directo', 'Facilita llamadas, WhatsApp, mensajes, solicitudes y reservas.'],
  ['▥', 'Actividad en un solo panel', 'Consulta las visitas y los clics de tu perfil junto a tus tareas pendientes.'],
];

const TOOLS = [
  ['🧾', 'Facturas y ventas', 'Organiza facturas, reservas, pedidos y boletos.'],
  ['📅', 'Reservas y citas', 'Administra disponibilidad, horarios y servicios reservables.'],
  ['🛍️', 'Tienda y ofertas', 'Muestra productos, cupones y especiales desde tu perfil.'],
  ['🎬', 'Contenido actualizado', 'Publica fotos, videos, reels e historias para tu negocio.'],
  ['⭐', 'Reseñas', 'Responde reseñas de Pichea y conecta tu perfil con Google.'],
  ['📈', 'Visibilidad', 'Revisa la actividad de tu perfil y explora opciones para destacarlo.'],
];

/** Página de captación para negocios. El acceso y las funciones apuntan al panel existente. */
export default async function Negocios() {
  const se = await getSession();
  return (
    <>
      <TopBar title="Pichea para negocios" back="/" />
      <div className="biz-page">
        <section className="biz-landing-hero">
          <div className="biz-landing-copy">
            <span className="biz-landing-kicker">PICHEA PARA NEGOCIOS · PUERTO RICO</span>
            <h1>Haz que más personas encuentren tu negocio.</h1>
            <p>Publica o reclama tu perfil, conecta con clientes y maneja las herramientas de tu negocio desde Pichea.</p>
            <div className="biz-landing-actions">
              {se ? (
                <Link href="/panel" className="biz-landing-primary">Entrar a mi panel <span aria-hidden="true">→</span></Link>
              ) : (
                <Link href="/entrar?next=%2Fpanel" className="biz-landing-primary">Entrar o crear cuenta <span aria-hidden="true">→</span></Link>
              )}
              <Link href="/publicar" className="biz-landing-secondary">Añadir negocio gratis</Link>
            </div>
            <Link href="/buscar" className="biz-claim-link">¿Tu negocio ya aparece en Pichea? Búscalo para reclamarlo.</Link>
            <div className="biz-landing-proof">
              <span><i>✓</i> Perfil gratis para empezar</span>
              <span><i>✓</i> Web y móvil</span>
              <span><i>✓</i> Tú controlas la información</span>
            </div>
          </div>

          <div className="biz-dashboard-preview" aria-label="Vista previa de las herramientas para negocios">
            <div className="biz-preview-head">
              <span className="biz-preview-logo">P</span>
              <span><b>Tu panel de negocio</b><small>Herramientas para administrar tu perfil</small></span>
              <span className="biz-preview-status"><i /> Listo</span>
            </div>
            <div className="biz-preview-welcome">
              <small>RESUMEN DEL NEGOCIO</small>
              <b>Todo lo importante, en un solo lugar.</b>
              <span>Actualiza tu perfil y mantén el contacto con tus clientes.</span>
            </div>
            <div className="biz-preview-stats">
              <div><small>Tu página</small><b>Fotos · servicios · horario</b></div>
              <div><small>Clientes</small><b>Mensajes · reservas · pedidos</b></div>
              <div><small>Actividad</small><b>Visitas · clics · tareas</b></div>
            </div>
            <div className="biz-preview-quick">
              <span><i>✎</i><b>Editar mi página</b><small>Datos y contenido</small><em>›</em></span>
              <span><i>▣</i><b>Ver mis reservas</b><small>Agenda y disponibilidad</small><em>›</em></span>
              <span><i>↗</i><b>Revisar actividad</b><small>Estadísticas del perfil</small><em>›</em></span>
            </div>
          </div>
        </section>

        <section className="biz-landing-section">
          <div className="biz-section-heading">
            <span className="biz-section-eyebrow">CRECE A TU RITMO</span>
            <h2>Más que una ficha de negocio</h2>
            <p>Las herramientas de Pichea ayudan a presentar tu negocio y atender a tus clientes en el mismo sitio.</p>
          </div>
          <div className="biz-benefit-grid">
            {BENEFITS.map(([icon, title, description]) => (
              <article className="biz-benefit-card" key={title}>
                <span className="biz-benefit-icon">{icon}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="biz-tools-section">
          <div className="biz-section-heading">
            <span className="biz-section-eyebrow">TU NEGOCIO, A TU MANERA</span>
            <h2>Herramientas para el día a día</h2>
            <p>Empieza con lo que necesitas y añade más cuando estés listo.</p>
          </div>
          <div className="biz-tools-grid">
            {TOOLS.map(([icon, title, description]) => (
              <article className="biz-tool-card" key={title}>
                <span aria-hidden="true">{icon}</span>
                <div><h3>{title}</h3><p>{description}</p></div>
              </article>
            ))}
          </div>
        </section>

        <section className="biz-steps-section">
          <div className="biz-section-heading">
            <span className="biz-section-eyebrow">EMPIEZA EN TRES PASOS</span>
            <h2>Tu perfil listo para crecer</h2>
          </div>
          <div className="biz-steps">
            <article><span>01</span><h3>Encuéntralo o publícalo</h3><p>Busca tu negocio en Pichea. Si todavía no está, crea tu perfil.</p></article>
            <article><span>02</span><h3>Completa tu página</h3><p>Añade fotos, horario, servicios, contacto y reseñas de Google.</p></article>
            <article><span>03</span><h3>Adminístralo desde el panel</h3><p>Atiende mensajes, reservas y pedidos, y revisa la actividad.</p></article>
          </div>
        </section>

        <section className="biz-faq-section">
          <div className="biz-section-heading">
            <span className="biz-section-eyebrow">PREGUNTAS FRECUENTES</span>
            <h2>Antes de empezar</h2>
          </div>
          <details><summary>¿Publicar mi negocio cuesta?</summary><p>Puedes crear tu perfil gratis. Pichea también ofrece funciones y opciones promocionales que se explican en tu panel.</p></details>
          <details><summary>¿Qué hago si ya veo mi negocio en Pichea?</summary><p>Búscalo y abre su ficha. Desde allí puedes iniciar el proceso para reclamarlo y administrar la información.</p></details>
          <details><summary>¿Qué puedo manejar desde el panel?</summary><p>Tu página, mensajes, reseñas, reservas, productos, cupones, facturas y otras herramientas disponibles para tu negocio.</p></details>
        </section>

        <section className="biz-final-cta" id="cuenta">
          <span className="biz-section-eyebrow">DA EL PRÓXIMO PASO</span>
          <h2>Tu negocio también puede estar en Pichea.</h2>
          <p>Crea tu cuenta o entra para empezar a manejar tu presencia en la isla.</p>
          <div className="biz-landing-actions">
            {se ? (
              <Link href="/panel" className="biz-landing-primary">Abrir mi panel <span aria-hidden="true">→</span></Link>
            ) : (
              <Link href="/entrar?next=%2Fpanel" className="biz-landing-primary">Entrar o crear cuenta <span aria-hidden="true">→</span></Link>
            )}
            <Link href="/publicar" className="biz-landing-secondary">Publicar negocio</Link>
          </div>
        </section>

        {!se && hasSupabase && (
          <section className="biz-account-section">
            <div>
              <span className="biz-section-eyebrow">ACCESO DE NEGOCIO</span>
              <h2>Entra o crea tu cuenta</h2>
              <p>Accede a tu panel para administrar tu negocio.</p>
            </div>
            <Suspense fallback={null}><AuthForm next="/panel" /></Suspense>
          </section>
        )}
        {!se && !hasSupabase && (
          <section className="biz-account-section">
            <div><h2>Publica tu negocio</h2><p>Completa el formulario para empezar.</p></div>
            <Link href="/publicar" className="biz-landing-primary">Añadir negocio gratis <span aria-hidden="true">→</span></Link>
          </section>
        )}
      </div>
    </>
  );
}
