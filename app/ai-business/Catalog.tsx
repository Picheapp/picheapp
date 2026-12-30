'use client';

import { useRef, useState } from 'react';
import { businessBookingPath, type BusinessTopic } from '@/lib/ai-business-booking';

const areas = [
  {
    id: 'mercadeo', name: 'AI Marketing', label: 'Mercadeo', color: '#ae3097',
    icon: 'M3 9h4l12-5v16L7 15H3zM7 9v6l2 6h4l-2-4M22 10v4',
    summary: 'Contenido, edición de videos y publicaciones programadas para tus redes.',
    example: '¿Lanzas un producto? Preparamos los artes, editamos los reels y dejamos la campaña lista para publicar en las fechas que apruebes.',
    features: ['Calendario de contenido y textos para redes', 'Diseño de artes y edición de videos verticales', 'Programación de publicaciones en Instagram y Facebook'],
  },
  {
    id: 'ads', name: 'Ads', label: 'Publicidad digital', color: '#135ce3',
    icon: 'M3 20h18M5 16v-4m6 4V9m6 7v-3M3 8l6-5 5 4 7-5m-5 0h5v5',
    summary: 'Anuncios en Google, Instagram y Facebook para recibir llamadas y mensajes.',
    example: 'Si ofreces servicios a domicilio, dirigimos los anuncios a los pueblos que atiendes y medimos qué campañas generan solicitudes de cotización.',
    features: ['Google Ads y Meta Ads', 'Segmentación por zona y servicio', 'Seguimiento del costo por contacto. La pauta se cotiza aparte.'],
  },
  {
    id: 'office', name: 'Virtual Office', label: 'Atención al cliente', color: '#6243e9',
    icon: 'M3 13v-2a9 9 0 0 1 18 0v6a4 4 0 0 1-4 4h-5M3 12h4v6H5a2 2 0 0 1-2-2zm18 0h-4v6h3',
    summary: 'Asistentes virtuales para atender mensajes, filtrar consultas y coordinar citas.',
    example: 'Mientras atiendes a un cliente, tu asistente le pregunta al próximo qué necesita, guarda sus datos y le ofrece los horarios disponibles.',
    features: ['Recepción virtual y bots de WhatsApp', 'Agenda, confirmaciones y recordatorios', 'Consultas complejas dirigidas a tu equipo'],
  },
  {
    id: 'administracion', name: 'Administración', label: 'Automatización', color: '#cc531b',
    icon: 'M3 3h7v6H3zm11 12h7v6h-7zM7 9v7a2 2 0 0 0 2 2h5m-3-3 3 3-3 3M14 6h7m-3-3 3 3-3 3',
    summary: 'Conecta formularios, cotizaciones y tareas con las herramientas que ya usas.',
    example: 'Cuando alguien pide una cotización, el flujo registra al contacto, asigna la solicitud a un vendedor y le recuerda dar seguimiento.',
    features: ['Automatización independiente o integrada a Virtual Office', 'Conexión de bots, formularios y CRM', 'Flujos para cotizaciones, facturas y avisos internos'],
  },
  {
    id: 'vision', name: 'AI Vision', label: 'Mesa Vision', color: '#06738f',
    icon: 'M3 8V4h5m8 0h5v4M3 16v4h5m8 0h5v-4M4 12q8-10 16 0-8 10-16 0M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
    summary: 'Mesa Vision detecta qué mesas están ocupadas y cuánto tiempo llevan en uso.',
    example: 'En plena hora de almuerzo, el anfitrión consulta la ocupación del salón y el tiempo por mesa para orientar a los clientes que esperan.',
    features: ['Detección de mesas mediante cámaras', 'Tiempo de ocupación y rotación de mesas', 'Evaluación del salón, las cámaras y la instalación'],
  },
  {
    id: 'commerce', name: 'AI Commerce', label: 'Digital Cards y web', color: '#ec4246',
    icon: 'M4 8h16l1 13H3zM8 10V7a4 4 0 0 1 8 0v3',
    summary: 'Tarjetas digitales, páginas web y tiendas con reservas y pagos en línea.',
    example: 'Con un escaneo de tu Digital Card, tus clientes pueden guardar tu contacto, ver tus servicios y reservar desde el celular.',
    features: ['Digital Cards con QR, Apple Wallet y Google Wallet', 'Páginas web, menús y tiendas en línea', 'Reservaciones, formularios y enlaces de pago'],
  },
  {
    id: 'comando', name: 'Command Center', label: 'Análisis de negocio', color: '#3044c0',
    icon: 'M3 3h7v10H3zm11 0h7v6h-7zM3 17h7v4H3zm11-4h7v8h-7z',
    summary: 'Ventas, campañas y tareas en un panel que también puedes contratar por separado.',
    example: 'Empieza el día viendo cuántas consultas entraron, cuántas terminaron en citas y qué oportunidades todavía necesitan seguimiento.',
    features: ['Panel independiente con tus indicadores', 'Integración de fuentes de datos compatibles', 'Reportes de ventas, tareas y resultados de campañas'],
  },
  {
    id: 'academy', name: 'AI Academy', label: 'Clases de IA', color: '#803cc7',
    icon: 'M2 9l10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v7',
    summary: 'Clases prácticas de inteligencia artificial y talleres para tu equipo.',
    example: 'Trae una tarea que repites todas las semanas. En el taller practicamos cómo convertirla en un proceso que tu equipo pueda reutilizar.',
    features: ['Clases para empresarios y profesionales', 'Creación de contenido, videos y anuncios con IA', 'Talleres corporativos de asistentes y automatización'],
  },
] as const;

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
