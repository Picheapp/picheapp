import Link from 'next/link';
import { fdate } from '@/lib/auth';
import { topicOf, type Post } from '@/lib/news';
import './news.css';

/** Portada de la nota: la foto propia si la hay; si no, una portada de Pichea con el tema. */
export function NewsCover({ p, big = false }: { p: Pick<Post, 'image_url' | 'topic' | 'title'>; big?: boolean }) {
  const t = topicOf(p.topic);
  if (p.image_url) return <div className={`nw-cover${big ? ' big' : ''}`} style={{ backgroundImage: `url(${p.image_url})` }} role="img" aria-label={p.title} />;
  return (
    <div className={`nw-cover gen${big ? ' big' : ''}`} style={{ background: `linear-gradient(135deg, ${t.color} 0%, #000 100%)` }} aria-hidden="true">
      <span className="nw-emoji">{t.emoji}</span>
      <span className="nw-topic">{t.label}</span>
    </div>
  );
}

export default function NewsCard({ p, row = false }: { p: Post; row?: boolean }) {
  return (
    <Link href={`/noticias/${p.slug}`} className={row ? 'nw-card row' : 'nw-card'}>
      <NewsCover p={p} />
      <div className="nw-body">
        <span className="nw-meta">
          <span className="nw-category">{topicOf(p.topic).label}</span>
          <span className="nw-separator"> · </span>
          <time dateTime={p.published_at || p.created_at}>{fdate(p.published_at || p.created_at)}</time>
        </span>
        <b>{p.title}</b>
        {p.summary && <span className="nw-sum">{p.summary}</span>}
        {p.source_name && <span className="nw-src">Fuente: {p.source_name}</span>}
      </div>
    </Link>
  );
}
