import SubShell from '@/components/panel/SubShell';
import { requireAdmin } from '@/lib/auth';
import Duplicados from './Duplicados';

export const metadata = { title: 'Fichas repetidas — Pichea' };
export const dynamic = 'force-dynamic';

export default async function DuplicadosPage() {
  await requireAdmin('/admin/duplicados');
  return (
    <SubShell base="/admin" tab="duplicados" subtitle="Compara las fichas repetidas y retira las que sobran. No se borra nada.">
      <Duplicados />
    </SubShell>
  );
}
