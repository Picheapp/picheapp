import OperationsDashboard from '@/components/OperationsDashboard';
import { getOperationsReport } from '@/lib/operations';
export const metadata={title:'Estadísticas del negocio — Pichea'};
export const dynamic='force-dynamic';
export default async function StatisticsPage({searchParams}:{searchParams:Promise<{days?:string}>}) {
  const {days}=await searchParams;
  const report=await getOperationsReport('merchant',days);
  return <OperationsDashboard report={report}/>;
}
