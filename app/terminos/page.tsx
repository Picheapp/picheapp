import Link from 'next/link';
import '@/components/pichea.css';
import TopBar from '@/components/TopBar';

export const metadata = {
  title: 'Condiciones de uso — Pichea',
  description: 'Condiciones generales para usar Pichea y las funciones que muestran contenido de Google Maps.',
};

const GOOGLE_TERMS = 'https://cloud.google.com/maps-platform/terms';
const GOOGLE_PRIVACY = 'https://policies.google.com/privacy';

export default function Terminos() {
  return (
    <>
      <TopBar title="Condiciones de uso" back="/" />
      <section className="section" style={{ paddingBottom: 24 }}>
        <div className="panel" style={{ gap: 12, lineHeight: 1.55 }}>
          <h1 style={{ fontSize: 22, margin: 0 }}>Condiciones de uso de Pichea</h1>
          <p className="sub">Última actualización: 17 de diciembre de 2026</p>
          <p>Al acceder o usar Pichea, aceptas estas condiciones. Pichea ayuda a descubrir negocios, eventos, servicios y anuncios; la información de cada publicación puede ser aportada por sus dueños, usuarios o fuentes externas.</p>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Uso de la plataforma</h2>
          <p>Usa Pichea de forma legal y respetuosa. No publiques información engañosa, contenido que no tengas derecho a compartir, spam ni material que infrinja los derechos de otras personas. Cada usuario es responsable de la información y el contenido que envía.</p>
          <p>Los perfiles y publicaciones pueden editarse, moderarse o retirarse cuando sea necesario para mantener la plataforma y atender reportes. Pichea puede actualizar sus funciones y estas condiciones; la fecha de actualización aparecerá en esta página.</p>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Google Maps y reseñas</h2>
          <p>Si eliges cargar reseñas de Google en una ficha, Pichea solicita datos actualizados a Google Places y los presenta con atribución y enlaces a Google Maps. El contenido de Google Maps se rige también por los <a href={GOOGLE_TERMS} target="_blank" rel="noopener noreferrer">Términos de Google Maps Platform</a> y la <a href={GOOGLE_PRIVACY} target="_blank" rel="noopener noreferrer">Política de privacidad de Google</a>. Las reseñas de Google pertenecen a sus autores; Pichea no las modifica ni las guarda para mostrarlas después.</p>

          <h2 style={{ fontSize: 17, margin: '8px 0 0' }}>Privacidad y contacto</h2>
          <p>Consulta la <Link href="/privacidad">Política de privacidad de Pichea</Link> para conocer qué datos se usan y cómo solicitar una copia o el borrado de datos. Para preguntas, escribe a <a href="mailto:picheapp@gmail.com">picheapp@gmail.com</a>.</p>
        </div>
      </section>
    </>
  );
}
