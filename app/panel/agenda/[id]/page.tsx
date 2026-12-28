import SubShell from '@/components/panel/SubShell';
import Agenda, { type AgendaParams } from '@/components/Agenda';
export const dynamic = 'force-dynamic';
export default function Page(props: AgendaParams) {
  return <SubShell base="/panel" tab="reservas" title="Booking Pro" subtitle="Agenda, equipo y cobros" back="/panel/agenda"><Agenda {...props} admin={true} /></SubShell>;
}
