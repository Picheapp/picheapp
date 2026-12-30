'use client';

import { useRef, useState } from 'react';
import { businessBookingPath, type BusinessTopic } from '@/lib/ai-business-booking';
import { areas } from '@/lib/ai-business-areas';

const path = '/ai-business-media/';
const intro = 'Hola, me interesa Pichea AI Business. ¿Podemos coordinar una consulta para mi negocio?';
function Icon({ d, size = 22 }: { d: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d}/></svg>;
}
const whatsapp = 'M3 21l1.4-5A9.3 9.3 0 1 1 8 19.8zM8.3 7.4l1.3 2.8-1 1.1a9 9 0 0 0 4.2 4.1l1.2-1.2 2.7 1.3q-.4 2-2.5 1.8c-3.7-.5-7.3-4.3-7.6-7.6q-.1-1.8 1.7-2.3';
const brand = <a className="pab-logo" href="/" aria-label="Inicio de Pichea"><img width="40" height="40" src="/logo-192.png" alt=""/>PICHEA<span>AI Business</span></a>;

function BookNow({ topic, service }: { topic: BusinessTopic; service: string }) {
  return <a className="pab-cta pab-book" href={businessBookingPath(topic)}
    aria-label={'Book Now · '+service+' en Pichea Marketing'}>
    <Icon size={18} d="M4 5h16v16H4zM4 10h16M8 3v4m8-4v4m-7 8 2 2 4-4"/>Book Now
  </a>;
}

export default function Catalog({ phone }: { phone: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [item, setItem] = useState<(typeof areas)[number]>(areas[0]);
  function show(area: typeof item) {
    setItem(area);
    dialog.current?.showModal();
    if (dialog.current) dialog.current.scrollTop = 0;
  }
  const contact = (message = intro) => 'https://wa.me/' + phone + '?text=' + encodeURIComponent(message);
  return <div id="pab">
    <div className="pab-hero">
      <img className="pab-cover" src={path+'portada.webp'} alt="" fetchPriority="high"/>
      <div className="pab-wrap">
        <div className="pab-head">
          {brand}
          <nav aria-label="AI Business">
            <a href="#soluciones">Soluciones</a>
            <a href="#mesa-vision">Mesa Vision</a>
            <button onClick={() => show(areas[7])}>AI Academy</button>
          </nav>
          <a href={contact()} className="pab-chat"><Icon d={whatsapp} size={19}/>WhatsApp</a>
        </div>
        <div className="pab-copy">
          <div className="pab-eyebrow">Pichea AI Business</div>
          <h1>Inteligencia artificial<br/><span>para tu negocio.</span></h1>
          <p>Automatiza la atención al cliente, organiza tu operación y lleva tus campañas de mercadeo a más personas en Puerto Rico.</p>
          <div className="pab-actions">
            <BookNow topic="general" service="AI Business"/>
            <a href="#soluciones">Ver soluciones <Icon d="M12 4v16m-6-6 6 6 6-6" size={17}/></a>
          </div>
        </div>
      </div>
    </div>
    <section id="soluciones" className="pab-wrap">
      <div className="pab-eyebrow">Servicios</div>
      <h2>Soluciones para tu negocio</h2>
      <div className="pab-grid">
        {areas.map(area => <article key={area.id} id={area.id}>
          <button className="pab-card" onClick={() => show(area)} aria-label={'Ver detalles de '+area.name}>
            <span className="pab-img"><img src={path+area.id+'.webp'} width="506" height="333" alt="" loading="lazy"/></span>
            <span className="pab-badge" style={{ background: area.color }}><Icon d={area.icon}/></span>
            <span className="pab-title">{area.name}<Icon d="M5 19 19 5M6 5h13v13" size={18}/></span>
            <span className="pab-summary">{area.summary}</span>
          </button>
          <BookNow topic={area.id} service={area.name}/>
        </article>)}
      </div>
    </section>
    <section className="pab-wrap pab-case" id="mesa-vision">
      <div className="pab-room">
        <img src={path+'vision.webp'} loading="lazy" width="506" height="333" alt="Ejemplo de un salón con tres mesas ocupadas"/>
        <span>Mesa 01 · 18 min</span><span>Mesa 02 · 42 min</span><span>Mesa 03 · 25 min</span>
        <small>Ejemplo ilustrativo</small>
      </div>
      <div className="pab-story">
        <div className="pab-eyebrow">AI Vision para restaurantes</div>
        <h2>Mesa Vision</h2>
        <p>¿Cuánto tiempo lleva ocupada cada mesa? Mesa Vision usa cámaras para mostrarle a tu equipo la ocupación del salón y ayudarle a manejar la lista de espera.</p>
        <BookNow topic="vision" service="Mesa Vision"/>
      </div>
    </section>
    <div className="pab-wrap pab-end">
      <h2>¿Qué quieres mejorar en tu negocio?</h2>
      <p>Cuéntanos cómo trabajas y te orientamos sobre qué puedes automatizar primero.</p>
      <a className="pab-cta" href={contact()}><Icon d={whatsapp}/>Hablar con Pichea</a>
    </div>
    <div className="pab-foot"><div className="pab-wrap">{brand}<a href="#pab">Volver arriba ↑</a></div></div>
    <dialog ref={dialog} aria-labelledby="pab-detail" onClick={e => {if (e.target === dialog.current) dialog.current?.close();}}>
      <div className="pab-detail">
        <button className="pab-close" aria-label="Cerrar" onClick={()=> dialog.current?.close()}><Icon d="M5 5l14 14M5 19 19 5"/></button>
        <img src={path+item.id+'.webp'} alt="" width="506" height="333"/>
        <div className="pab-info">
          <div className="pab-eyebrow">{item.label}</div>
          <h2 id="pab-detail">{item.name}</h2>
          <p>{item.example}</p>
          <ul>{item.features.map(f=><li key={f}><Icon d="M4 12l5 5L20 6" size={18}/>{f}</li>)}</ul>
          {item.id==='commerce' && <a className="pab-more" href="/tarjeta-digital">Ver la tarjeta digital →</a>}
          <BookNow topic={item.id} service={item.name}/>
          <a className="pab-help" href={contact('Hola, me interesa '+item.name+' ('+item.label+') de Pichea AI Business. ¿Me envían información y precios?')}><Icon d={whatsapp} size={19}/>{item.id==='academy'?'Consultar fechas y cupos':'Cotizar por WhatsApp'}</a>
        </div>
      </div>
    </dialog>
  </div>;
}
