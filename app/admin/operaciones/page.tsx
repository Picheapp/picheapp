import OperationsDashboard from '@/components/OperationsDashboard';
import { getOperationsReport } from '@/lib/operations';
export const metadata={title:'Centro de operaciones — Pichea'};
export const dynamic='force-dynamic';
export default async function OperationsPage({searchParams}:{searchParams:Promise<{days?:string}>}) {
  const {days}=await searchParams;
  const report=await getOperationsReport('admin',days);
  return <OperationsDashboard report={report}/>;
}
