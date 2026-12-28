import SubShell from '@/components/panel/SubShell';
import { db, requireAdmin } from '@/lib/auth';
import { OutcomesView } from './OutcomesView';
import { outcomeReport } from './report-data';

export const dynamic='force-dynamic';
export const metadata={title:'Resultados y conversiones · Admin PICHEA',robots:{index:false,follow:false}};

export default async function ResultsPage({searchParams}:{searchParams:Promise<{dias?:string}>}){
 await requireAdmin('/admin/estadisticas/resultados');
 const requested=Number((await searchParams).dias);
 const days=[7,30,90].includes(requested)?requested:30;
 return <SubShell base="/admin" tab="estadisticas" title="Resultados y conversiones" subtitle="El interés y las gestiones confirmadas" back="/admin/estadisticas"><OutcomesView report={await outcomeReport(db(),days)} days={days}/></SubShell>;
}
