import TopBar from '@/components/TopBar';
import { requireAdmin } from '@/lib/auth';
import ImporterClient from './ImporterClient';

export const metadata = { title: 'Importador de negocios — Pichea' };
export const dynamic = 'force-dynamic';

/** Admin: busca negocios (Platea, webs y Google Places), los deja pendientes y se aprueban al directorio. */
export default async function ImporterPage() {
  await requireAdmin();
  return (
    <>
      <TopBar title="Importador de negocios" back="/admin" />
      <ImporterClient />
    </>
  );
}
