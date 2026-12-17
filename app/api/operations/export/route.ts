import { getOperationsReport, type Scope } from '@/lib/operations';
import { csvField } from '@/lib/operations-metrics';
export const dynamic='force-dynamic';
export async function GET(req:Request){
  const {searchParams}=new URL(req.url);
  const scope=searchParams.get('scope');
  if(scope!=='admin'&&scope!=='merchant') return new Response('Ámbito inválido',{status:400});
  const report=await getOperationsReport(scope as Scope,searchParams.get('days'));
  const rows:(string|number)[][]=[
    ['Métrica','Valor','Alcance'],['Período (días)',report.days,'Incluye hoy en AST'],['Actualizado',report.asOf,'UTC'],
    ['Fichas publicadas',report.catalog.published,'Acumulado'],['Reservas',report.bookings,'Período'],['Pedidos',report.orders,'Período'],
    ['Reservas pendientes',report.pendingBookings,'Acumulado'],['Pedidos pendientes',report.pendingOrders,'Acumulado'],
    ['Clics al perfil',report.catalog.clicks,'Acumulado'],['Visitas',report.catalog.views,'Acumulado'],
    ...(scope==='admin'?[['Pagos brutos USD',report.grossPayments,'Período; status paid']]:[['Reservas marcadas pagadas USD',report.paidBookings,'Período, sin canceladas'],['Pedidos marcados pagados USD',report.flaggedPaidOrders,'Período, sin cancelados']]),
    ...report.modules.map(m=>[m.name,m.count,m.detail]),
    [],['Fecha','Reservas','Pedidos'],...report.trend.bookings.map((d,i)=>[d.date,d.value,report.trend.orders[i].value])
  ];
  return new Response('\ufeff'+rows.map(r=>r.map(csvField).join(',')).join('\r\n'),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':`attachment; filename="pichea-${scope}-${report.days}d.csv"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
