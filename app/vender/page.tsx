import SmartList from '@/components/panel/SmartList';
import ConvList from '@/components/panel/ConvList';
import ZohoFrame from '@/components/panel/ZohoFrame';
import PanelShortcuts from '@/components/PanelShortcuts';
import PushToggle from '@/components/PushToggle';
import SettingsHub, { SettingsCard } from '@/components/panel/SettingsHub';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { ActBtn, Chip, DashHero, DTabs, Empty, Kpis, Notice, Sec } from '@/components/Dash';
import { db, fdate, ftime, getSettings, money, requireSession } from '@/lib/auth';
import { ccat } from '@/lib/market';
import { hasStripe } from '@/lib/stripe';
import { classifiedAction } from '@/app/actions/more';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Panel de vendedor — Pichea' };

type C = { id: string; title: string; category: string; price: number | null; town: string; photo_url: string | null; status: string; boosted: boolean; views: number; created_at: string };
type Conv = { id: string; subject: string; last_at: string; customer_id: string };

export default async function Vender({ searchParams }: { searchParams: Promise<{ tab?: string; nuevo?: string; sinpago?: string }> }) {
  const { tab = 'resumen', nuevo, sinpago } = await searchParams;
  const se = await requireSession('/vender');
  const c = db();
  let items: C[] = [];
  let convs: Conv[] = [];
  if (c) {
    const [a, b] = await Promise.all([
      c.from('classifieds').select('id,title,category,price,town,photo_url,status,boosted,views,created_at').eq('owner_id', se.user.id).order('created_at', { ascending: false }),
      c.from('conversations').select('id,subject,last_at,customer_id').eq('owner_id', se.user.id).eq('kind', 'classified').order('last_at', { ascending: false }).limit(50),
    ]);
    items = (a.data as C[]) || [];
    convs = (b.data as Conv[]) || [];
  }
  const st = await getSettings();
  const active = items.filter((i) => i.status === 'approved');
  const sold = items.filter((i) => i.status === 'sold');
  const views = items.reduce((n, i) => n + (i.views || 0), 0);
  const value = active.reduce((n, i) => n + Number(i.price || 0), 0);

  const dashboardTabs = [
    { key: 'resumen', label: 'Resumen' },
    { key: 'anuncios', label: 'Anuncios', badge: items.filter((i) => i.status === 'pending').length },
    { key: 'mensajes', label: 'Interesados', badge: convs.length },
    { key: 'ajustes', label: 'Configuración' },
  ];

  return (
    <>
      <DashHero
        title="Panel de vendedor"
        subtitle="Tus anuncios en el Market de Pichea"
        s={se}
        active="/vender"
        action={
          <Link href="/vender/nuevo" className="icon-btn" aria-label="Nuevo anuncio" style={{ background: '#F52235' }}>
            <Icon name="plus" size={20} stroke={2.4} />
          </Link>
        }
      />
      <DTabs
        base="/vender"
        tab={tab}
        tabs={dashboardTabs}
        desktopOnly
      />
      <ZohoFrame base="/vender" tab={tab} tabs={dashboardTabs} subtitle="Tus anuncios en el Market de Pichea">
      {nuevo && <Notice>¡Anuncio enviado! Lo revisamos y lo publicamos pronto.</Notice>}
      {sinpago && <Notice kind="err">Los pagos en línea se activan pronto. Te contactamos para destacar tu anuncio (ATH Móvil o tarjeta).</Notice>}

      {tab === 'resumen' && (
        <>
          <Sec>
            <Kpis
              items={[
                { label: 'Anuncios activos', value: active.length },
                { label: 'Vendidos', value: sold.length, color: '#1E6B3E' },
                { label: 'Vistas totales', value: views },
                { label: 'Valor en venta', value: money(value) },
                { label: 'Interesados', value: convs.length },
                { label: 'En revisión', value: items.filter((i) => i.status === 'pending').length, color: '#8A5A00' },
              ]}
            />
          </Sec>
          <PanelShortcuts base="/vender" tab={tab} tabs={dashboardTabs} />
          <Sec title="Consejos para vender más" last>
            <div className="panel">
              <p>Anuncios con foto reciben muchas más visitas. Responde rápido en Interesados. Destaca tu anuncio por {money(st.boost_price)} para salir primero.</p>
              <Link href="/vender/nuevo" className="cta" style={{ height: 46, fontSize: 15 }}>
                Publicar anuncio
              </Link>
            </div>
          </Sec>
        </>
      )}

      {tab === 'anuncios' && items.length > 0 && <Sec><Kpis items={[{ label: 'A la venta', value: active.length }, { label: 'En revisión', value: items.filter((i) => i.status === 'pending').length }, { label: 'Vendidos', value: sold.length, color: '#1E6B3E' }, { label: 'Valor en venta', value: money(value) }]} /></Sec>}
      {tab === 'anuncios' && (
        <Sec last>
          {items.length === 0 ? (
            <Empty cta={{ href: '/vender/nuevo', label: 'Publicar anuncio' }}>No tienes anuncios todavía.</Empty>
          ) : (
            <SmartList>
              {items.map((i) => (
                <div key={i.id} className="drow">
                  <div className="top">
                    <div className="row gap-12" style={{ minWidth: 0 }}>
                      <div className="thumb" style={{ width: 56, height: 56, borderRadius: 12, flexShrink: 0, background: i.photo_url ? `center/cover url(${i.photo_url})` : ccat(i.category).bg }} />
                      <div style={{ minWidth: 0 }}>
                        <Link href={`/clasificados/${i.id}`} className="t">{i.title}</Link>
                        <div className="m">
                          {i.price ? money(i.price) : 'Consultar'} · {i.views} vistas · {fdate(i.created_at)}
                        </div>
                      </div>
                    </div>
                    <Chip status={i.status} label={i.boosted && i.status === 'approved' ? 'Destacado' : undefined} />
                  </div>
                  <div className="acts">
                    {i.status === 'approved' && <ActBtn action={classifiedAction} fields={{ id: i.id, action: 'sold' }} label="Marcar vendido" kind="green" />}
                    {i.status === 'approved' && !i.boosted && (
                      <ActBtn action={classifiedAction} fields={{ id: i.id, action: 'boost' }} label={`Destacar ${money(st.boost_price)}${hasStripe() ? '' : ''}`} kind="red" />
                    )}
                    {(i.status === 'sold' || i.status === 'rejected') && <ActBtn action={classifiedAction} fields={{ id: i.id, action: 'relist' }} label="Volver a publicar" />}
                    <ActBtn action={classifiedAction} fields={{ id: i.id, action: 'delete' }} label="Borrar" kind="ghost" />
                  </div>
                </div>
              ))}
            </SmartList>
          )}
        </Sec>
      )}

      {tab === 'mensajes' && (
        <Sec last>
          {convs.length === 0 ? (
            <Empty>Cuando alguien te escriba por un anuncio, aparecerá aquí.</Empty>
          ) : (
            <ConvList convs={convs} uid={se.user.id} />
          )}
        </Sec>
      )}
      {tab === 'ajustes' && (
        <SettingsHub
          top={<SettingsCard title="Notificaciones" sub="Entérate al momento cuando alguien te escriba por un anuncio."><PushToggle /></SettingsCard>}
          groups={[
            { title: 'Anuncios', sub: 'Lo que vendes en el Market', items: [
              { label: 'Publicar anuncio', note: 'Fotos, precio y pueblo', href: '/vender/nuevo', icon: 'plus' },
              { label: 'Mis anuncios', note: 'Marcar vendido, destacar o borrar', href: '/vender?tab=anuncios', icon: 'card' },
              { label: 'Interesados', note: 'Conversaciones con compradores', href: '/vender?tab=mensajes', icon: 'chat' },
            ] },
            { title: 'Mi cuenta', sub: 'Lo que ven los compradores de ti', items: [
              { label: 'Datos y contacto', note: 'Nombre, foto y cómo te contactan', href: '/perfil?tab=ajustes', icon: 'user' },
              { label: 'Avisos', note: 'Historial de notificaciones', href: '/perfil?tab=notificaciones', icon: 'bell' },
            ] },
          ]}
        />
      )}
      {tab !== 'resumen' && <PanelShortcuts base="/vender" tab={tab} tabs={dashboardTabs} />}
      </ZohoFrame>
    </>
  );
}
