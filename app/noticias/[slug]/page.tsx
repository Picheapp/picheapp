import type { Metadata } from 'next';
import { cache } from 'react';
import NewsShare from './NewsShare';
import { articleUrl, socialImage } from './share';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { Sec } from '@/components/Dash';
import NewsCard, { NewsCover } from '@/components/NewsCard';
import { fdate } from '@/lib/auth';
import { getPost, getPosts, topicOf } from '@/lib/news';
import { getListing } from '@/lib/db';

export const revalidate = 300;

const readPost = cache(getPost);

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = await readPost(slug);
  if (!p || p.status !== 'approved') return { title: 'Noticias — Pichea' };
  const url = articleUrl(p.slug);
  const image = socialImage(p);
  const description = (p.summary?.trim() || p.body?.trim() || p.title).slice(0, 160);
  return {
    title: `${p.title} — Pichea`, description, alternates: { canonical: url },
    openGraph: {
      type: 'article', url, siteName: 'Pichea Noticias', locale: 'es_PR',
      title: p.title, description, images: [image],
      publishedTime: p.published_at || p.created_at, section: topicOf(p.topic).label,
    },
    twitter: { card: 'summary_large_image', title: p.title, description, images: [{ url: image.url, alt: image.alt }] },
  };
}

type RelatedClip = { path: string; title: string; source: string; url: string; note: string };
const relatedClips: Record<string, RelatedClip> = {
  '/noticias-media/cuba-dhe-ttphmgl': {
    path: '/noticias-media/cuba-dhfbbuhsw5w',
    title: 'En otra grabación se escuchan varios estruendos',
    source: '@dillywaypr en Instagram',
    url: 'https://www.instagram.com/reel/DhfBBuHsW5w/',
    note: 'La cámara recorre una calle de noche y apunta hacia los balcones y el cielo. Se oyen voces y varios estruendos. Aunque una persona los atribuye a un bombardeo, el video no permite identificar la causa de los ruidos ni confirmar dónde o cuándo se grabó.',
  },
};

function NewsVideo({ video, title }: { video: string; title: string }) {
  return (
    <video
      controls playsInline preload="metadata" aria-label={title}
      src={video + '.mp4?v=2'} poster={video + '.poster.jpg'}
      style={{ display: 'block', margin: '0 auto', width: 'min(100%, 40.5svh, 440px)', aspectRatio: '9 / 16', background: '#000', borderRadius: 16 }}
    >
      <track kind="captions" srcLang="es" label="Español" src={video + '.vtt'} />
      <a href={video + '.mp4?v=2'}>Ver video</a>
    </video>
  );
}

export default async function Nota({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await readPost(slug);
  if (!p || p.status !== 'approved') notFound();
  const [more, biz] = await Promise.all([getPosts({ status: 'approved', limit: 4, topic: p.topic || undefined }), p.listing_id ? getListing(p.listing_id) : Promise.resolve(null)]);
  // Una portada *.video.jpg identifica un MP4 local con póster vertical y subtítulos.
  const video = p.image_url?.match(/^https:\/\/picheapp\.com(\/noticias-media\/[\w-]+)\.video\.jpg$/)?.[1];
  const related = video ? relatedClips[video] : undefined;
  const paras = p.body.split(/\n{1,}/).map((x) => x.trim()).filter(Boolean);
  return (
    <>
      <TopBar title={topicOf(p.topic).label} back="/noticias" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': p.kind === 'blog' ? 'BlogPosting' : 'NewsArticle',
            headline: p.title,
            url: articleUrl(p.slug),
            image: socialImage(p).url,
            description: p.summary,
            datePublished: p.published_at,
            author: { '@type': 'Organization', name: 'Pichea' },
            publisher: { '@type': 'Organization', name: 'Pichea', logo: { '@type': 'ImageObject', url: 'https://picheapp.com/icon-512.png' } },
            dateModified: p.published_at || p.created_at,
            ...(p.source_url ? { isBasedOn: p.source_url, citation: p.source_url } : {}),
          }).replace(/</g, '\\u003c'),
        }}
      />
      <Sec>
        <article className="nw-art">
          {video ? (
            <NewsVideo video={video} title={p.title} />
          ) : <NewsCover p={p} big />}
          {related && <p className="sub">Dos videos sin verificar · Pichea Noticias añadió música de fondo a ambas grabaciones.</p>}
          {p.image_url && p.image_credit && <span className="sub">{video ? 'Video' : 'Foto'}: {p.image_credit}</span>}
          <span className="nw-meta">
            {topicOf(p.topic).label} · {fdate(p.published_at, { day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
          <h1>{p.title}</h1>
          <NewsShare title={p.title} url={articleUrl(p.slug)} />
          {p.summary && <p className="lead">{p.summary}</p>}
          <div className="txt">
            {paras.map((x, i) => (
              <p key={i}>{x}</p>
            ))}
          </div>
          {related && (
            <section style={{ marginBlock: 24 }}>
              <h2>{related.title}</h2>
              <NewsVideo video={related.path} title={related.title} />
              <span className="sub">Video: <a href={related.url} target="_blank" rel="noopener">{related.source}</a> · Edición de Pichea Noticias</span>
              <p>{related.note}</p>
            </section>
          )}
          {p.source_url && (
            <div className="nw-source">
              <b>Fuente</b>
              <span>
                {related ? 'Primer video publicado por ' : video ? 'Video original de ' : 'Resumen escrito por Pichea a partir de la nota de '}
                <a href={p.source_url} target="_blank" rel="noopener">
                  {p.source_name || new URL(p.source_url).hostname.replace(/^www\./, '')}
                </a>
                {video ? '.' : '. Lee la nota completa en su sitio.'}
              </span>
            </div>
          )}
          {biz && (
            <Link href={`/negocio/${biz.id}`} className="addbar">
              <span>
                <b>{biz.name}</b>
                <small>Ver el negocio en Pichea</small>
              </span>
              <span className="addbtn">Ver</span>
            </Link>
          )}
        </article>
      </Sec>
      {more.posts.filter((x) => x.id !== p.id).length > 0 && (
        <Sec title="Más noticias" last>
          <div className="list">
            {more.posts
              .filter((x) => x.id !== p.id)
              .slice(0, 3)
              .map((x) => (
                <NewsCard key={x.id} p={x} row />
              ))}
          </div>
        </Sec>
      )}
    </>
  );
}
