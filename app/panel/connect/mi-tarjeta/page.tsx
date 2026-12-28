import SubShell from '@/components/panel/SubShell';
import { notFound } from 'next/navigation';
import { db, requireSession } from '@/lib/auth';
import { connectEnabled } from '@/lib/connect-server';
import { makeShareLinks } from '@/lib/connect-card';
import { saveGratisMemberCard } from '@/app/actions/connect-gratis-group';
import { Sec } from '@/components/Dash';

export const dynamic='force-dynamic';
export const metadata={title:'Mi tarjeta de equipo · Pichea Connect'};
type Card={card_id:string;name:string;job_title:string|null;work_phone:string|null;work_email:string|null;slug:string;business_slug:string;company:string;is_public:boolean};

export default async function MemberCard({searchParams}:{searchParams:Promise<{error?:string;ok?:string}>}) {
  if(!connectEnabled()) notFound();
  const s=await requireSession('/panel/connect/mi-tarjeta'), c=db(), sp=await searchParams;
  const r=s.user.email&&s.user.email_confirmed_at&&c?await c.rpc('connect_gratis_member_cards',{p_email:s.user.email}):null;
  const cards=(r?.data??[]) as Card[];
  return <SubShell base="/panel" tab="connect" title="Mi tarjeta de equipo" subtitle="Tus datos en la tarjeta digital de tu negocio"><div id="tarjetas"><Sec>
    {typeof sp.ok==='string'&&<p role="status">{sp.ok.slice(0,150)}</p>}
    {typeof sp.error==='string'&&<p role="alert">{sp.error.slice(0,150)}</p>}
    {r?.error?<p role="alert">No pudimos cargar tu tarjeta. Vuelve a intentar.</p>:!cards.length&&<p>No tienes una tarjeta asignada con esta cuenta. Entra con el correo que usó el dueño del negocio.</p>}
    {cards.map(card=><form key={card.card_id} className="form panel" action={saveGratisMemberCard}>
      <h2>{card.company}</h2>
      <input type="hidden" name="card_id" value={card.card_id}/>
      <label className="field">Nombre<input name="name" defaultValue={card.name} maxLength={100} required/></label>
      <label className="field">Puesto<input name="job_title" defaultValue={card.job_title??''} maxLength={100}/></label>
      <label className="field">Teléfono de trabajo<input type="tel" name="work_phone" defaultValue={card.work_phone??''} maxLength={40}/></label>
      <label className="field">Correo de trabajo<input type="email" name="work_email" defaultValue={card.work_email??''} maxLength={254}/></label>
      <button type="submit" className="cta">Guardar mi tarjeta</button>
      {card.is_public?<a href={makeShareLinks(card.card_id,card.business_slug,card.slug).profile}>Abrir y compartir mi tarjeta</a>:<p>El dueño del negocio publica tu tarjeta cuando esté lista.</p>}
    </form>)}
  </Sec></div></SubShell>;
}
