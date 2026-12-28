import SubShell from '@/components/panel/SubShell';
import { requireAdmin } from '@/lib/auth';
import BuscadorClient from './BuscadorClient';

export const metadata = { title: 'Buscador de negocios — Pichea' };
export const dynamic = 'force-dynamic';

/** Admin: busca negocios por pueblo y categoría (Platea + web del negocio) y los guarda como pendientes. */
export default async function BuscadorPage() {
  await requireAdmin();
  return (
    <SubShell base="/admin" tab="importer" title="Buscador de negocios" subtitle="Busca por pueblo y categoría y guarda los que faltan" back="/admin/importer">
      <BuscadorClient />
    </SubShell>
  );
}
