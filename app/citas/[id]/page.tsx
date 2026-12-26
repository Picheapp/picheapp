import Agenda, { type AgendaParams } from '@/components/Agenda';
export const dynamic = 'force-dynamic';
export default function Page(props: AgendaParams) {
  return <Agenda {...props} admin={false} />;
}
