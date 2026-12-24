import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { Sec } from '@/components/Dash';
import NewsCard, { NewsCover } from '@/components/NewsCard';
import { fdate } from '@/lib/auth';
import { getPost, getPosts, topicOf } from '@/lib/news';
import { getListing } from '@/lib/db';
import { publicUrl } from '@/lib/public-sections';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getPost(slug);
  if (!p || p.status !== 'approved') return { title: 'Noticias — Pichea' };
  const canonical = publicUrl(`/noticias/${encodeURIComponent(p.slug)}`);
  const description = p.summary.slice(0, 160);
  return {
    title: `${p.title} — Pichea`,
    description,
    alternates: { canonical },
    robots: { googleBot: { 'max-image-preview': 'large' as const } },
    openGraph: {
      type: 'article' as const, url: canonical, title: p.title, description,
      ...(p.image_url ? { images: [p.image_url] } : {}),
      ...(p.published_at ? { publishedTime: p.published_at } : {}),
    },
  };
}

export default async function Nota({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getPost(slug);
  if (!p || p.status !== 'approved') notFound();
  const [more, biz] = await Promise.all([getPosts({ status: 'approved', limit: 4, topic: p.topic || undefined }), p.listing_id ? getListing(p.listing_id) : Promise.resolve(null)]);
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
            description: p.summary,
            datePublished: p.published_at,
            mainEntityOfPage: publicUrl(`/noticias/${encodeURIComponent(p.slug)}`),
            ...(p.image_url ? { image: [p.image_url] } : {}),
            author: { '@type': 'Organization', name: 'Pichea' },
            ...(p.source_url ? { isBasedOn: p.source_url, citation: p.source_url } : {}),
          }).replace(/</g, '\\u003c'),
        }}
      />
      <Sec>
        <article className="nw-art">
          <NewsCover p={p} big />
          {p.image_url && p.image_credit && <span className="sub">Foto: {p.image_credit}</span>}
          <span className="nw-meta">
            {topicOf(p.topic).label} · {fdate(p.published_at, { day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
          <h1>{p.title}</h1>
          {p.summary && <p className="lead">{p.summary}</p>}
          <div className="txt">
            {paras.map((x, i) => (
              <p key={i}>{x}</p>
            ))}
          </div>
          {p.source_url && (
            <div className="nw-source">
              <b>Fuente</b>
              <span>
                Resumen escrito por Pichea a partir de la nota de{' '}
                <a href={p.source_url} target="_blank" rel="noopener">
                  {p.source_name || new URL(p.source_url).hostname.replace(/^www\./, '')}
                </a>
                . Lee la nota completa en su sitio.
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
