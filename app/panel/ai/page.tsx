import { Sec } from '@/components/Dash';
import { requireSession } from '@/lib/auth';
import { myListings } from '@/lib/panel';
import PanelShell from '../PanelShell';
import AiStudio from './AiStudio';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pichea AI para negocios — Pichea' };

export default async function PanelAi({ searchParams }: { searchParams: Promise<{ t?: string; texto?: string }> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/ai');
  const listings = await myListings(se);
  return (
    <PanelShell se={se} tab="ai" subtitle="Posts, ofertas y respuestas escritas por Pichea AI" empty={listings.length === 0}>
      <Sec title="✨ Pichea AI" last>
        <AiStudio listings={listings.map((l) => ({ id: l.id, name: l.name }))} start={{ task: sp.t, input: sp.texto?.slice(0, 1500) }} />
      </Sec>
    </PanelShell>
  );
}
