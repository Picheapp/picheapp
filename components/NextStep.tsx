import Link from 'next/link';
import css from './next-step.module.css';

type Action = [string, string];
export function NextStep({title, hint, actions=[], steps=[], image}:{
 title:string; hint:string; actions?:Action[]; steps?:string[]; image?:string;
}) {
 return <section className={css.box} aria-label={title}>
   {image && <img src={image} width={94} height={116} alt="" loading="lazy" />}
   <div className={css.body}>
    <h2>{title}</h2><p>{hint}</p>
    {actions.length>0 && <div className={css.links}>{actions.map(([label,url])=><Link key={url} href={url}>{label}</Link>)}</div>}
    {steps.length>0 && <details><summary>Cómo funciona</summary><ol>{steps.map(step=><li key={step}>{step}</li>)}</ol></details>}
   </div>
 </section>;
}
export function CardPromo(){
 return <NextStep title="Digital Card" image="/tarjeta-digital/wallet.webp" hint="Comparte tu WhatsApp, tus citas y tus redes con un solo QR. Administra las tarjetas de tu equipo desde Pichea Connect." actions={[["Probar tarjeta","/tarjeta-digital"],["Ver planes","/tarjeta-digital#planes"],["Abrir Connect","/panel/connect"]]} />;
}
