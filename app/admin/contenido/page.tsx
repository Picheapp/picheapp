import SubShell from '@/components/panel/SubShell';
import { requireAdmin } from '@/lib/auth';
import CargarContenido from './CargarContenido';

export const metadata = { title: 'Cargar contenido — Pichea' };
export const dynamic = 'force-dynamic';

export default async function ContenidoPage() {
  await requireAdmin('/admin/contenido');
  return (
    <SubShell base="/admin" tab="importer" subtitle="Lugares turísticos, negocios y servicios públicos listos para el directorio">
      <CargarContenido />
    </SubShell>
  );
}
