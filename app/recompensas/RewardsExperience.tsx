import Link from 'next/link';
import {db,getSession} from '@/lib/auth';
import TopBar from '@/components/TopBar';
import {Empty,Sec} from '@/components/Dash';
import {Hidden,OperationNotice,OpsCard} from '@/components/Operations';
import {T} from '@/components/I18n';
import {claimCredits,redeemOffer} from '@/app/actions/operations';
import {displayRewardPoints,rewardBadges,rewardMilestone} from '@/lib/reward-progress';
import './reward-progress.css';

type Offer={id:string;listing_id:string;title:string;details:string;cost:number;stock:number;listings:{name:string}|null};
type Redemption={id:string;listing_id:string;title:string;details:string;cost:number;state:string};
type Progress={visits:number;spent:number;used:number};
const labels:Record<string,string>={'first-visit':'01','explorer':'05','regular':'10','first-redemption':'★','reward-pro':'★★★'};
const fmt=new Intl.NumberFormat('es-PR');

export default async function RewardsExperience({result}:{result?:string}){
 const s=await getSession(), c=db(), user=s&&!s.profile.banned?s.user.id:null;
 const [available,summary,history]= c ? await Promise.all([
  c.from('reward_offers').select('id,listing_id,title,details,cost,stock,listings!inner(name,status)').eq('active',true).gt('stock',0).eq('listings.status','approved').order('created_at',{ascending:false}).limit(100),
  user ? c.rpc('pichea_reward_progress_v2',{p_user:user}) : Promise.resolve(null),
  user ? c.from('reward_redemptions').select('id,listing_id,title,details,cost,state').eq('user_id',user).order('created_at',{ascending:false}).limit(25) : Promise.resolve(null),
 ]) : [null,null,null];
 const raw=summary?.error?null:summary?.data as Progress|null;
 const stats=raw && [raw.visits,raw.spent,raw.used].every(n=>Number.isSafeInteger(n)&&n>=0) ? raw : null;
 const balance=stats?Math.max(0,stats.visits-stats.spent):null;
 const badges=stats?rewardBadges(stats):[];
 const next=stats?rewardMilestone(stats):null;
 const offers=(available?.data??[]) as unknown as Offer[];
 const past=(history?.data??[]) as Redemption[];

 return <>
  <TopBar title="Pichea Rewards" back="/perfil"/>
  <OperationNotice result={result}/>
  <Sec>
   <div className="loyalty-hero">
    <span>PICHEA REWARDS</span><h2><T es="Sal. Gana. Canjea." en="Go out. Earn. Redeem."/></h2>
    <p><T es="Tu saldo de recompensas" en="Your rewards balance"/></p>
    <strong>{balance===null?'—':fmt.format(displayRewardPoints(balance))} <small><T es="puntos de canje" en="reward points"/></small></strong>
    <p><T es="Una reserva con check-in verificado vale 100 puntos de canje. Tus puntos de nivel se mantienen aparte." en="A verified check-in earns 100 reward points. Your level points stay separate."/></p>
    {!user ? <Link className="btn-s" href="/entrar?next=%2Frecompensas"><T es="Entrar a mi cuenta" en="Sign in"/></Link> :
     <form action={claimCredits}><button className="btn-s" type="submit"><T es="Reclamar visitas verificadas" en="Claim verified visits"/></button></form>}
    {user&&!stats&&<p role="status"><T es="No pudimos consultar tu saldo. No se ha descontado nada." en="Your balance is unavailable. Nothing was deducted."/></p>}
   </div>
  </Sec>
  {user&&stats&&<Sec title="Badges y logros">
   {next&&<p><T es="Próximo logro:" en="Next achievement:"/> <strong><T es={next.es} en={next.en}/></strong> · {next.current}/{next.goal}</p>}
   <div className="loyalty-badges">{badges.map(b=><article key={b.id} className={'loyalty-badge'+(b.achieved?' earned':'')}>
    <span className="loyalty-medal" aria-hidden="true">{labels[b.id]}</span>
    <h3><T es={b.es} en={b.en}/></h3><p><T es={b.detail} en={b.detailEn}/></p>
    <p><strong>{b.achieved?<T es="Desbloqueado" en="Unlocked"/>:<>{b.current}/{b.goal}</>}</strong></p>
   </article>)}</div>
  </Sec>}
  <Sec title="Premios y descuentos">
   {!c||available?.error?<Empty>No pudimos cargar el catálogo.</Empty>:offers.length===0?<Empty>Los negocios participantes publicarán sus beneficios aquí.</Empty>:
   <div className="ops-grid">{offers.map(o=><OpsCard key={o.id}>
    <span className="ops-pill">{fmt.format(displayRewardPoints(o.cost))} puntos</span>
    <h3>{o.title}</h3>{o.listings?.name&&<Link href={'/negocio/'+encodeURIComponent(o.listing_id)}>{o.listings.name}</Link>}
    <p>{o.details}</p><p className="sub">{o.stock} disponibles</p>
    {user?<form action={redeemOffer}><Hidden name="offer_id" value={o.id}/><button type="submit" className="cta" disabled={balance===null||balance<o.cost}>
      {balance===null?'Saldo no disponible':balance<o.cost?'Puntos insuficientes':'Canjear por '+fmt.format(displayRewardPoints(o.cost))+' puntos'}
    </button></form>:<Link href="/entrar?next=%2Frecompensas">Entrar para canjear</Link>}
   </OpsCard>)}</div>}
  </Sec>
  {user&&<Sec title="Mis canjes" last>{history?.error?<Empty>No pudimos cargar tus canjes.</Empty>:past.length===0?<Empty>Aún no has canjeado beneficios.</Empty>:past.map(r=><OpsCard key={r.id} title={r.title}>
   <p>{r.details}</p><Link href={'/negocio/'+encodeURIComponent(r.listing_id)}>Ver negocio</Link>
   <p className="sub">{fmt.format(displayRewardPoints(r.cost))} puntos · {r.state==='used'?'Utilizado':'Listo para usar'}</p>
   {r.state==='issued'&&<><p className="sub">Muestra este código en el negocio. Solo puede usarse una vez.</p><code className="ops-code">{r.id}</code></>}
  </OpsCard>)}</Sec>}
 </>;
}
