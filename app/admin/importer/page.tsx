import SubShell from '@/components/panel/SubShell';
import { requireAdmin } from '@/lib/auth';
import ImporterClient from './ImporterClient';

export const metadata = { title: 'Importador de negocios — Pichea' };
export const dynamic = 'force-dynamic';

/** Admin: busca negocios (Platea, webs y Google Places), los deja pendientes y se aprueban al directorio. */
export default async function ImporterPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  await requireAdmin(tab === 'actualizar' ? '/admin/importer?tab=actualizar' : '/admin/importer');
  return (
    <SubShell base="/admin" tab="importer" subtitle="Encuentra negocios de Puerto Rico, revisa la fuente y aprueba lo que irá al directorio">
      <ImporterClient initialTab={tab === "actualizar" ? "actualizar" : "buscar"} />
    </SubShell>
  );
}
