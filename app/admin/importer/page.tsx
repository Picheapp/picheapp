import TopBar from '@/components/TopBar';
import { requireAdmin } from '@/lib/auth';
import ImporterClient from './ImporterClient';

export const metadata = { title: 'Importador de negocios — Pichea' };
export const dynamic = 'force-dynamic';

/** Admin: busca negocios (Platea, webs y Google Places), los deja pendientes y se aprueban al directorio. */
export default async function ImporterPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  await requireAdmin(tab === 'actualizar' ? '/admin/importer?tab=actualizar' : '/admin/importer');
  return (
    <>
      <TopBar title="Importador de negocios" back="/admin" />
      <ImporterClient initialTab={tab === "actualizar" ? "actualizar" : "buscar"} />
    </>
  );
}
