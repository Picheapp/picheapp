import TopBar from '@/components/TopBar';
import { requireAdmin } from '@/lib/auth';
import BuscadorClient from './BuscadorClient';

export const metadata = { title: 'Buscador de negocios — Pichea' };
export const dynamic = 'force-dynamic';

/** Admin: busca negocios por pueblo y categoría (Platea + web del negocio) y los guarda como pendientes. */
export default async function BuscadorPage() {
  await requireAdmin();
  return (
    <>
      <TopBar title="Buscador de negocios" back="/admin" />
      <BuscadorClient />
    </>
  );
}
