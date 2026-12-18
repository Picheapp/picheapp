import { Sec } from '@/components/Dash';
import { db, requireSession } from '@/lib/auth';
import { myListings } from '@/lib/panel';
import { SELECT_EDIT, photosOf } from '@/lib/aiEdit';
import PanelShell from '../PanelShell';
import AiStudio from './AiStudio';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Pichea AI para negocios — Pichea' };

export default async function PanelAi({ searchParams }: { searchParams: Promise<{ id?: string; texto?: string }> }) {
  const sp = await searchParams;
  const se = await requireSession('/panel/ai');
  const listings = await myListings(se);
  const sel = listings.find((l) => l.id === sp.id) || listings[0];
  const c = db();
  const { data } = sel && c ? await c.from('listings').select(SELECT_EDIT).eq('id', sel.id).maybeSingle() : { data: null };
  const l = data as { id: string; name: string; photo_url: string | null; gallery: string[] | null } | null;
  return (
    <PanelShell se={se} tab="ai" subtitle="Cambia tu página y organiza tus fotos con Pichea AI" empty={listings.length === 0}>
      <Sec title="✨ Pichea AI" last>
        {l && (
          <AiStudio
            key={l.id}
            listings={listings.map((x) => ({ id: x.id, name: x.name }))}
            current={{ id: l.id, name: l.name, photos: photosOf(l) }}
            start={sp.texto?.slice(0, 1500)}
          />
        )}
      </Sec>
    </PanelShell>
  );
}
