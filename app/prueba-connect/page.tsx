import { notFound } from 'next/navigation';
import ConnectOverview, { type OvStat } from '@/components/connect/Overview';
import AdminOverview from '@/components/connect/AdminOverview';
import Steps from '@/components/connect/Steps';
import css from '@/components/connect/panel.module.css';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Connect de prueba · Pichea' };

// Solo en vista previa: el resumen de Connect (negocio y admin) con datos de ejemplo, para revisarlo sin entrar.
export default async function Page({ searchParams }: { searchParams: Promise<{ vista?: string; movil?: string }> }) {
  if (process.env.VERCEL_ENV === 'production') notFound();
  const sp = await searchParams, admin = sp.vista === 'admin', phone = sp.movil === '1';
  const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
  const iso = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();
  const wave = (i: number, k: number) => Math.max(0, Math.round(k * (1 + Math.sin(i / 3)) + i / 4));
  const stats: OvStat[] = [];
  for (let i = 0; i < 30; i++) {
    const d = day(29 - i);
    stats.push({ card_id: 'c1', day: d, item: 'view', hits: wave(i, 6) }, { card_id: 'c2', day: d, item: 'view', hits: wave(i + 5, 3) });
    stats.push({ card_id: 'c1', day: d, item: 'qr', hits: wave(i + 2, 2) }, { card_id: 'c2', day: d, item: 'nfc', hits: i % 4 ? 0 : 1 });
    if (i % 2) stats.push({ card_id: 'c1', day: d, item: 'chat', hits: wave(i, 2) }, { card_id: 'c1', day: d, item: 'contact', hits: i % 3 ? 1 : 2 });
    if (i % 3 === 0) stats.push({ card_id: 'c1', day: d, item: 'phone', hits: 2 }, { card_id: 'c2', day: d, item: 'apple', hits: 1 }, { card_id: 'c1', day: d, item: 'booking', hits: 1 }, { card_id: 'c2', day: d, item: 'share', hits: 1 });
  }
  const route = '/prueba-connect?x=1';
  const overview = <ConnectOverview business="Pichea Marketing" route={route} max={2} freeUntil={iso(24 * 300)} stats={stats} qrHref={route}
    cards={[
      { id: 'c1', name: 'Johnny Mestre', role: 'CEO · Ventas', photo: null, live: true, hidden: false, profile: '#' },
      { id: 'c2', name: 'María Torres', role: 'Diseño', photo: null, live: false, hidden: false, profile: null },
    ]}
    contacts={[
      { id: 'k1', name: 'Carlos Rivera', card: 'Johnny Mestre', created_at: iso(-3) },
      { id: 'k2', name: 'Ana López', card: 'Johnny Mestre', created_at: iso(-30) },
    ]}
    appts={[
      { id: 'a1', name: 'Luis Ortiz', starts_at: iso(20), status: 'pending' },
      { id: 'a2', name: 'Sofía Díaz', starts_at: iso(-6), status: 'confirmed' },
    ]}
    setup={[
      { key: 'crear', label: 'Crea tu primera tarjeta', done: true, href: route },
      { key: 'publicar', label: 'Publica una tarjeta', done: true, href: route },
      { key: 'foto', label: 'Pon tu foto de perfil', done: false, href: route },
      { key: 'logo', label: 'Sube el logo de tu negocio', done: true, href: route },
      { key: 'cita', label: 'Enciende el botón de cita', done: false, href: route },
      { key: 'compartir', label: 'Comparte tu QR o enlace', done: true, href: route },
    ]} />;
  const adminView = <AdminOverview base="/prueba-connect?vista=admin" accounts={14} accountsTotal={17} cards={23} publicCards={18} openLeads={3} promosActive={1}
    leads={[
      { id: 'l1', name: 'Pedro Santos', business: 'Barbería El Corte', phone: '+17875550101', handled: false, created_at: iso(-5), plan: 'Pro' },
      { id: 'l2', name: 'Lucía Vega', business: 'Café Boricua', phone: '+17875550102', handled: false, created_at: iso(-28), plan: null },
      { id: 'l3', name: 'Jorge Ruiz', business: 'Ruiz Plumbing', phone: '+17875550103', handled: true, created_at: iso(-80), plan: 'Individual' },
      { id: 'l4', name: 'Marta Colón', business: 'Uñas Marta', phone: '+17875550104', handled: false, created_at: iso(-200), plan: null },
    ]}
    redeemed={[0, 2, 3, 7, 9, 12, 15, 21].map((n, i) => ({ code: 'GRATIS2027', listing_id: 'x' + i, created_at: iso(-24 * n - 2), free_until: iso(24 * (365 - n)), ended_at: null, listings: { name: ['Dakiti Bar & Bites', 'Toro Pinto Cleaning', 'Power Solar', 'LIVMED', 'Tony Punta Cana', 'Club Brava', 'Rienier Refrigeration', 'Jorge Handy Plumbing'][i] } }))} />;
  const other = (t: string) => <p className="sub" style={{ padding: 16 }}>{t} (en la página real sale el contenido de siempre).</p>;
  return <main style={{ maxWidth: phone ? 390 : 1240, margin: '0 auto', padding: '16px 0 40px' }}>
    <p className="sub" style={{ padding: '0 16px' }}>Vista previa con datos de ejemplo · <a href="/prueba-connect">Panel del negocio</a> · <a href="/prueba-connect?vista=admin">Admin</a></p>
    <div className={css.wrap}>
      {admin ? <Steps label="Menú de Connect para admin" start="resumen" steps={[
        { key: 'resumen', label: 'Resumen', icon: 'grid', hint: '', content: adminView },
        { key: 'membresias', label: 'Membresías', icon: 'idcard', hint: '', content: other('Membresías') },
        { key: 'solicitudes', label: 'Solicitudes', icon: 'users', hint: '3 por atender', alert: true, content: other('Solicitudes') },
        { key: 'codigos', label: 'Códigos', icon: 'tag', hint: '', content: other('Códigos') },
        { key: 'activar', label: 'Activar negocio', icon: 'key', hint: '', content: other('Activar negocio') },
        { key: 'marca', label: 'Marca propia', icon: 'sparkles', hint: '', content: other('Marca propia') },
        { key: 'catalogo', label: 'Catálogo', icon: 'calculator', hint: '', content: other('Catálogo') },
      ]} /> : <Steps label="Menú de Pichea Connect" start="resumen" steps={[
        { key: 'resumen', label: 'Resumen', icon: 'grid', hint: '', content: overview },
        { key: 'tarjeta', label: 'Tarjeta', icon: 'idcard', hint: '', content: other('Tarjetas') },
        { key: 'contactos', label: 'Contactos', icon: 'users', hint: '', content: other('Contactos') },
        { key: 'marca', label: 'Marca', icon: 'sparkles', hint: '', content: other('Marca') },
        { key: 'booking', label: 'Booking Pro', icon: 'calendar', hint: '1 por confirmar', alert: true, content: other('Booking Pro') },
        { key: 'cita', label: 'Botón de cita', icon: 'hand', hint: '', content: other('Botón de cita') },
        { key: 'numeros', label: 'Tus números', icon: 'pulse', hint: '', content: other('Tus números') },
      ]} />}
    </div>
  </main>;
}
