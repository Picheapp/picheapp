import Link from 'next/link';
import Icon from '@/components/Icon';
import { publicUrl } from '@/lib/public-sections';
import { pressArchive, type PressKind } from '@/lib/press-archive';
import styles from './press.module.css';

const descriptions: Record<PressKind, { label: string; action: string }> = {
  video: { label: 'Reportaje en video', action: 'Ver reportaje' },
  articulo: { label: 'Artículo', action: 'Leer artículo' },
  audio: { label: 'Entrevista en audio', action: 'Escuchar entrevista' },
  mencion: { label: 'Mención en boletín', action: 'Ver boletín' },
  comunicado: { label: 'Comunicado de Pichea', action: 'Abrir comunicado (PDF)' },
};
const dateLabel = new Intl.DateTimeFormat('es-PR', { day:'numeric', month:'long', year:'numeric', timeZone:'UTC' });
const description = 'Reportajes, entrevistas y comunicados sobre Pichea App en Puerto Rico. Consulta cada publicación en su fuente original.';

export const metadata = {
  title: 'Pichea en la prensa — Reportajes y entrevistas',
  description,
  alternates: { canonical: publicUrl('/prensa') },
  openGraph: { title:'Pichea en la prensa', description, url:publicUrl('/prensa'), type: 'website' as const },
};

function PressCards({ releases }: { releases: boolean }) {
  return <div className={styles.grid} data-releases={releases}>
    {pressArchive.filter(item=>(item.kind === 'comunicado') === releases).map(item=>{
      const meta=descriptions[item.kind];
      return <article key={item.id} className={styles.card}>
        <div className={styles.cover} data-kind={item.kind} aria-hidden="true">
          {item.photo && <img className={styles.coverPhoto} src={item.photo} alt="" loading="lazy" decoding="async" />}
          <span className={styles.coverLabel}>{meta.label}</span>
          <div className={styles.coverBrand}>
            {item.logo ? <img className={styles.outletLogo} src={item.logo} alt="" loading="lazy" decoding="async" /> : <div className={styles.coverTitle}>{item.outlet}</div>}
          </div>
          {item.photoCredit && <small className={styles.photoCredit}>Imagen: {item.photoCredit}</small>}
          {!item.photo && <Icon name={item.kind === 'audio' ? 'chat' : item.kind === 'mencion' ? 'bell' : 'grid'} size={46} />}
        </div>
        <div className={styles.body}>
          <p className={styles.byline}><b>{item.outlet}</b><span aria-hidden="true"> · </span><time dateTime={item.date}>{dateLabel.format(new Date(item.date + 'T12:00:00Z'))}</time></p>
          <h3>{item.title}</h3>
          <p>{item.summary}</p>
          <a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={meta.action + ' en ' + item.outlet + ': ' + item.title}>{meta.action} <Icon name="chevron" size={16} /></a>
        </div>
      </article>;
    })}
  </div>;
}

export default function PressPage() {
  return <div className={styles.page}>
    <header className={styles.hero}>
      <div className={styles.heroText}>
        <p>SALA DE PRENSA</p>
        <h1>Pichea en la prensa</h1>
        <p>Reportajes y entrevistas sobre cómo nació Pichea y lo que hemos creado para Puerto Rico.</p>
      </div>
      <nav className={styles.jump} aria-label="Secciones de prensa">
        <a href="#cobertura">Cobertura y entrevistas</a><a href="#comunicados">Comunicados de Pichea</a>
      </nav>
    </header>
    <section id="cobertura" className={styles.section} aria-labelledby="prensa-cobertura">
      <h2 id="prensa-cobertura">Cobertura y entrevistas</h2>
      <PressCards releases={false} />
    </section>
    <section id="comunicados" className={styles.section} aria-labelledby="prensa-comunicados">
      <h2 id="prensa-comunicados">Comunicados de Pichea</h2>
      <p className={styles.intro}>Publicaciones de Pichea LLC distribuidas a través de servicios de prensa.</p>
      <PressCards releases />
    </section>
    <footer className={styles.footer}>
      <Link href="/noticias">Ir a Pichea Noticias</Link>
      <Link href="/negocios">Pichea para negocios</Link>
    </footer>
  </div>;
}
