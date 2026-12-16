import TopBar from '@/components/TopBar';
import Chat from './Chat';

export const metadata = { title: 'Pichea AI — Pregúntale a Pichea' };

export default async function Asistente({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return (
    <>
      <TopBar title="Pichea AI" back="/" />
      <Chat initial={q?.slice(0, 300)} />
    </>
  );
}
