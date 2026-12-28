import { publicUrl, siteSections } from '@/lib/public-sections';
import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { Empty, Sec } from '@/components/Dash';
import NewsCard from '@/components/NewsCard';
import { getPosts, TOPICS } from '@/lib/news';

export const revalidate = 300;
import { pageMeta } from '@/lib/seo';
export const metadata = pageMeta({ title: 'Pichea Noticias — Puerto Rico', description: siteSections.find(s => s.path === '/noticias')?.description, path: '/noticias' });

export default async function Noticias({ searchParams }: { searchParams: Promise<{ tema?: string; tipo?: string }> }) {
  const sp = await searchParams;
  const topic = TOPICS[sp.tema || ''] ? sp.tema : undefined;
  const kind = sp.tipo === 'blog' ? 'blog' : undefined;
  const { posts } = await getPosts({ status: 'approved', limit: 60, topic, kind });
  return (
    <>
      <TopBar title="Noticias" />
      <Sec>
        <div className="nw-chips">
          <Link href="/noticias" className={!topic && !kind ? 'on' : ''}>
            Todo
          </Link>
          <Link href="/noticias?tipo=blog" className={kind ? 'on' : ''}>
            Blog de Pichea
          </Link>
          {Object.entries(TOPICS).map(([k, t]) => (
            <Link key={k} href={`/noticias?tema=${k}`} className={topic === k ? 'on' : ''}>
              {t.emoji} {t.label}
            </Link>
          ))}
        </div>
      </Sec>
      <Sec last>
        {posts.length === 0 ? (
          <Empty>Pronto vas a ver aquí las noticias de Puerto Rico explicadas en corto, con su fuente.</Empty>
        ) : (
          <div className="nw-grid">
            {posts.map((p) => (
              <NewsCard key={p.id} p={p} />
            ))}
          </div>
        )}
      </Sec>
    </>
  );
}
