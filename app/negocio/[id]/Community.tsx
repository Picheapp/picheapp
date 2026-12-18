import Link from 'next/link';
import Icon from '@/components/Icon';
import { askQuestion, cancelWaitlist, joinWaitlist, logVisit, saveToCollection, reportCommunityContent } from '@/app/actions/community';
import type { CommunityData } from '@/lib/community';
import { WAITLIST_LABELS } from '@/lib/community-rules';
import styles from './community.module.css';

export const COMMUNITY_MESSAGES: Record<string,string> = {
  db:'No pudimos completar la acción. Intenta de nuevo más tarde.',
  permiso:'No tienes permiso para hacer este cambio.',
  invalido:'Revisa los datos e intenta nuevamente.',
  limite:'Alcanzaste el límite por ahora.',
  'pregunta-invalida':'Escribe una pregunta de al menos 10 caracteres.',
  'sin-dueno':'Este negocio aún no tiene un responsable registrado.',
  pregunta:'Enviamos tu pregunta al negocio. Se publicará cuando la responda.',
  guardado:'Guardado en tu colección.',
  visita:'Visita añadida a tu historial privado.',
  turno:'Ya estás en la lista de espera. Consulta aquí el estado de tu turno.',
  'turno-existe':'Ya tienes un turno activo en este negocio.',
  actualizado:'Cambios guardados.',
  archivo:'Escoge un archivo JPG, PNG, WebP o MP4 de hasta 3 MB.',
  'archivo-existe':'Ya tienes un adjunto. Elimínalo si quieres subir otro.',
  'archivo-pendiente':'Adjunto enviado para moderación.',
  reporte:'Reporte recibido. El equipo de Pichea lo revisará.',
};
export function CommunityNotice({code}:{code?:string}) {
  return code && COMMUNITY_MESSAGES[code] ? <p role="status" className={styles.notice}>{COMMUNITY_MESSAGES[code]}</p> : null;
}
export function ReportContent({listingId,refId,kind}:{listingId:string;refId:string;kind:'review'|'question'}) {
  return <details className={styles.report}><summary>Reportar contenido</summary><form className={styles.form} action={reportCommunityContent}>
    <input type="hidden" name="listing_id" value={listingId}/><input type="hidden" name="ref" value={refId}/><input type="hidden" name="kind" value={kind}/>
    <label>Motivo<select name="reason" required defaultValue=""><option value="" disabled>Escoge un motivo</option>{['Información personal','Contenido ofensivo','Fraude o spam','Otro'].map(r=><option key={r}>{r}</option>)}</select></label>
    <label>Detalles (opcional)<textarea name="details" rows={2} maxLength={600}/></label>
    <button type="submit" className={styles.secondary}>Enviar reporte</button>
  </form></details>;
}
export default function Community({id,owner,data,code}:{id:string;owner:boolean;data:CommunityData;code?:string}) {
  if (!data.ready) return null;
  const login = '/entrar?next='+encodeURIComponent('/negocio/'+id);
  const listing = <input type="hidden" name="listing_id" value={id}/>;
  return (
    <section id="comunidad" className={styles.community} aria-label="Comunidad">
      <CommunityNotice code={code}/>
      <div className={styles.tools}>
        <div className={styles.card}>
          <div className={styles.head}><span className={styles.icon}><Icon name="grid" size={20}/></span><div><h3>Mis colecciones</h3><p>Organiza lugares que quieres visitar.</p></div></div>
          {data.signedIn ? <details><summary className={styles.secondary}>Guardar en una colección</summary><form action={saveToCollection} className={styles.form}>{listing}
            {data.collections.length>0 && <><label htmlFor="collection-id">Colección existente</label><select id="collection-id" name="collection_id" defaultValue=""><option value="">Escoge una colección</option>{data.collections.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></>}
            <label htmlFor="collection-name">O crea una nueva</label><input id="collection-name" name="name" maxLength={60} placeholder="Mis favoritos de San Juan"/>
            <button type="submit" className={styles.primary}>Guardar lugar</button>
          </form></details> : <Link href={login} className={styles.secondary}>Entrar para guardar</Link>}
          <Link className={styles.link} href="/perfil/colecciones">Ver mis colecciones</Link>
        </div>
        <div className={styles.card}>
          <div className={styles.head}><span className={styles.icon}><Icon name="pin" size={20}/></span><div><h3>Estuve aquí</h3><p>Guarda tu visita de forma privada.</p></div></div>
          {data.visited ? <span className={styles.status}><Icon name="check" size={16}/> Visita registrada hoy</span> : data.signedIn ? <form action={logVisit}>{listing}<button className={styles.secondary} type="submit">Registrar visita</button></form> : <Link href={login} className={styles.secondary}>Entrar para registrar</Link>}
          <Link className={styles.link} href="/perfil/colecciones#visitas">Ver mi historial</Link>
        </div>
      </div>
      {(data.waitlistEnabled || data.turn) && <div id="espera" className={styles.card}>
        <div className={styles.head}><span className={styles.icon}><Icon name="bell" size={20}/></span><div><h3>Lista de espera</h3><p>Únete sin reservar y recibe un aviso en Pichea cuando llegue tu turno.</p></div></div>
        {data.turn ? <div className={styles.form}><strong className={styles.status}>{WAITLIST_LABELS[data.turn.state]} · {data.turn.guests} persona{data.turn.guests!==1?'s':''}</strong><p>El negocio maneja los turnos. Revisa tus avisos en Pichea.</p><form action={cancelWaitlist}>{listing}<input type="hidden" name="id" value={data.turn.id}/><button type="submit" className={styles.secondary}>Cancelar mi turno</button></form></div>
        : data.signedIn ? <form action={joinWaitlist} className={styles.form}>{listing}<label htmlFor="community-guests">Cantidad de personas</label><select id="community-guests" name="guests" defaultValue="2">{Array.from({length:20},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select><button type="submit" className={styles.primary}>Unirme a la lista</button></form>
        : <Link href={login} className={styles.primary}>Entrar para unirme</Link>}
      </div>}
      <div id="preguntas" className={styles.card}>
        <div className={styles.head}><span className={styles.icon}><Icon name="chat" size={20}/></span><div><h3>Preguntas y respuestas</h3><p>Resuelve tus dudas antes de ir.</p></div></div>
        {data.questions.length===0 && <p className={styles.empty}>Todavía no hay preguntas respondidas.</p>}
        {data.questions.map(q=><article className={styles.question} key={q.id}><h4>{q.question}</h4><div className={styles.answer}><strong>Respuesta del negocio</strong><p>{q.answer}</p></div>{data.signedIn&&<ReportContent listingId={id} refId={q.id} kind="question"/>}</article>)}
        {data.pending.map(q=><div className={styles.question} key={q.id}><strong>{q.question}</strong><p>Pendiente de respuesta (solo visible para ti y el negocio).</p></div>)}
        {owner ? data.signedIn ? <details><summary className={styles.secondary}>Hacer una pregunta</summary><form action={askQuestion} className={styles.form}>{listing}<label htmlFor="community-question">Tu pregunta</label><textarea id="community-question" name="question" rows={3} required minLength={10} maxLength={500} placeholder="¿Tienen estacionamiento?"/><p>Evita incluir teléfonos, direcciones privadas o información personal.</p><button className={styles.primary} type="submit">Enviar pregunta</button></form></details>
        : <Link href={login} className={styles.secondary}>Entrar para preguntar</Link> : <p>El negocio todavía no ha reclamado este perfil.</p>}
      </div>
    </section>
  );
}
